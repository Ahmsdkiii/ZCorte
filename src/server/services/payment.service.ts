import "server-only";

import { NotificationType, OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { z } from "zod";

import { env } from "@/config/env";
import { requireUser } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { paymentRepository } from "@/server/repositories/payment.repository";
import { orderLifecycleService } from "@/server/services/order-lifecycle.service";
import { telegramNotificationService } from "@/server/services/telegram-notification.service";
import {
  getPaymentGateway,
  getSimulatedPaymentGateway,
} from "@/server/integrations/payment/payment-gateway.factory";
import {
  markPaidInputSchema,
  retryPaymentInputSchema,
  simulatePaymentInputSchema,
  type MarkPaidInput,
  type RetryPaymentInput,
  type SimulatePaymentInput,
} from "@/validators/payment.schema";

const MARK_PAID_REASON = "Payment confirmed by the payment gateway.";
const SIMULATED_PAID_REASON = "Simulated payment confirmed (R0 Demo).";

export interface PaymentInstruction {
  method: PaymentMethod;
  amount: number;
  expiresAt: string;
}

export interface PaymentStateResult {
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
}

interface PaymentNotification {
  orderNumber: string;
  paymentId: string;
  type: (typeof NotificationType)["ORDER_PAID" | "PAYMENT_NEEDS_ATTENTION"];
  expectedAmount: number;
  receivedAmount: number;
}

function parseInput<T>(schema: z.ZodType<T>, rawInput: unknown, fallbackMessage: string): T {
  const parsed = schema.safeParse(rawInput);
  if (parsed.success) return parsed.data;

  const fieldErrors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[field] = messages.map(String);
    }
  }
  throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? fallbackMessage, {
    ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
  });
}

function throwInvalidOrderState(): never {
  throw new AppError("INVALID_STATE_TRANSITION", "This order is not awaiting payment.");
}

function assertPaymentWindow(order: { status: OrderStatus; expiresAt: Date }, now: Date): void {
  if (order.status !== OrderStatus.PENDING_PAYMENT || order.expiresAt <= now) {
    throwInvalidOrderState();
  }
}

async function createPendingPayment(
  tx: TransactionClient,
  input: { orderId: string; orderNumber: string; method: PaymentMethod; amount: number }
): Promise<Omit<PaymentInstruction, "expiresAt">> {
  const gateway = getPaymentGateway();
  const reference = await gateway.createPayment({
    orderNumber: input.orderNumber,
    method: input.method,
    amount: input.amount,
  });
  const payment = await paymentRepository.createPendingPayment(
    {
      orderId: input.orderId,
      method: input.method,
      provider: gateway.provider,
      providerRef: reference.providerRef,
      amount: input.amount,
    },
    tx
  );
  return { method: payment.method, amount: payment.amount };
}

async function recordNotificationAfterCommit(notification: PaymentNotification): Promise<void> {
  try {
    await telegramNotificationService.recordPaymentNotification(notification);
  } catch (error) {
    console.error("Failed to record payment notification after commit.", {
      orderNumber: notification.orderNumber,
      type: notification.type,
      error: error instanceof Error ? error.message : "Unknown notification error",
    });
  }
}

async function markPaid(rawInput: unknown): Promise<PaymentStateResult> {
  const input = parseInput<MarkPaidInput>(
    markPaidInputSchema,
    rawInput,
    "Invalid payment settlement input."
  );
  const now = new Date();
  const providerOwner = await paymentRepository.findProviderOwner(input.providerRef);
  if (!providerOwner) throw new AppError("NOT_FOUND", "Payment not found.");
  await orderLifecycleService.expireDueOrders(now, { userId: providerOwner.order.userId });
  const result = await withTransaction(async (tx) => {
    const candidate = await paymentRepository.findPaymentByProviderRef(input.providerRef, tx);
    if (!candidate) throw new AppError("NOT_FOUND", "Payment not found.");

    await paymentRepository.lockOrderById(candidate.orderId, tx);
    const payment = await paymentRepository.findPaymentByProviderRef(input.providerRef, tx);
    if (!payment) throw new AppError("NOT_FOUND", "Payment not found.");

    if (
      payment.order.status === OrderStatus.PAID &&
      payment.status === PaymentStatus.PAID &&
      input.amount === payment.order.total
    ) {
      return {
        state: {
          orderNumber: payment.order.orderNumber,
          orderStatus: OrderStatus.PAID,
          paymentStatus: PaymentStatus.PAID,
        },
        notification: null,
      };
    }

    assertPaymentWindow(payment.order, now);
    if (payment.status !== PaymentStatus.PENDING) throwInvalidOrderState();

    if (input.amount !== payment.order.total) {
      const attention = await paymentRepository.updatePaymentStatus(
        payment.id,
        PaymentStatus.PENDING,
        PaymentStatus.NEEDS_ATTENTION,
        tx
      );
      if (attention.count !== 1) throwInvalidOrderState();
      return {
        state: {
          orderNumber: payment.order.orderNumber,
          orderStatus: OrderStatus.PENDING_PAYMENT,
          paymentStatus: PaymentStatus.NEEDS_ATTENTION,
        },
        notification: {
          orderNumber: payment.order.orderNumber,
          paymentId: payment.id,
          type: NotificationType.PAYMENT_NEEDS_ATTENTION,
          expectedAmount: payment.order.total,
          receivedAmount: input.amount,
        },
      };
    }

    const updatedOrder = await paymentRepository.markOrderPaid(payment.orderId, now, tx);
    if (updatedOrder.count !== 1) throwInvalidOrderState();

    const updatedPayment = await paymentRepository.updatePaymentStatus(
      payment.id,
      PaymentStatus.PENDING,
      PaymentStatus.PAID,
      tx,
      now
    );
    if (updatedPayment.count !== 1) {
      throw new AppError("INTERNAL_ERROR", "Pending payment could not be settled.");
    }

    await paymentRepository.createPaidStatusHistory(
      {
        orderId: payment.orderId,
        actorUserId: input.actorUserId,
        reason: input.actorUserId ? SIMULATED_PAID_REASON : MARK_PAID_REASON,
      },
      tx
    );

    return {
      state: {
        orderNumber: payment.order.orderNumber,
        orderStatus: OrderStatus.PAID,
        paymentStatus: PaymentStatus.PAID,
      },
      notification: {
        orderNumber: payment.order.orderNumber,
        paymentId: payment.id,
        type: NotificationType.ORDER_PAID,
        expectedAmount: payment.order.total,
        receivedAmount: input.amount,
      },
    };
  });

  if (result.notification) await recordNotificationAfterCommit(result.notification);
  return result.state;
}

async function simulatePayment(rawInput: unknown): Promise<PaymentStateResult> {
  const { userId } = await requireUser();
  if (env.PAYMENT_MODE !== "simulated") {
    throw new AppError("FORBIDDEN", "Payment simulation is not enabled.");
  }

  const input = parseInput<SimulatePaymentInput>(
    simulatePaymentInputSchema,
    rawInput,
    "Invalid simulated payment input."
  );
  const now = new Date();
  await orderLifecycleService.expireDueOrders(now, { userId });
  const gateway = getSimulatedPaymentGateway();

  const prepared = await withTransaction(async (tx) => {
    await paymentRepository.lockOrderByNumber(input.orderNumber, tx);
    const order = await paymentRepository.findUserOrder(input.orderNumber, userId, tx);
    if (!order) throw new AppError("NOT_FOUND", "Order not found.");

    const currentPayment = order.payments[0];
    if (
      input.outcome === "success" &&
      order.status === OrderStatus.PAID &&
      currentPayment?.status === PaymentStatus.PAID
    ) {
      return { alreadyPaid: true as const, orderNumber: order.orderNumber };
    }
    if (
      input.outcome === "failure" &&
      order.status === OrderStatus.PENDING_PAYMENT &&
      currentPayment?.status === PaymentStatus.FAILED
    ) {
      return { alreadyFailed: true as const, orderNumber: order.orderNumber };
    }

    assertPaymentWindow(order, now);
    if (!currentPayment || currentPayment.status !== PaymentStatus.PENDING) {
      throwInvalidOrderState();
    }
    if (!currentPayment.providerRef) {
      throw new AppError("INTERNAL_ERROR", "Payment gateway reference is missing.");
    }

    return {
      alreadyPaid: false as const,
      alreadyFailed: false as const,
      orderId: order.id,
      paymentId: currentPayment.id,
      providerRef: currentPayment.providerRef,
      amount: currentPayment.amount,
    };
  });

  if ("alreadyPaid" in prepared && prepared.alreadyPaid) {
    return {
      orderNumber: prepared.orderNumber,
      orderStatus: OrderStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
    };
  }
  if ("alreadyFailed" in prepared && prepared.alreadyFailed) {
    return {
      orderNumber: prepared.orderNumber,
      orderStatus: OrderStatus.PENDING_PAYMENT,
      paymentStatus: PaymentStatus.FAILED,
    };
  }

  const simulation = await gateway.simulatePayment({
    outcome: input.outcome,
    providerRef: prepared.providerRef,
    amount: prepared.amount,
  });

  if (simulation.status === "PAID") {
    return markPaid({
      providerRef: prepared.providerRef,
      amount: simulation.amount,
      actorUserId: userId,
    });
  }

  return withTransaction(async (tx) => {
    await paymentRepository.lockOrderById(prepared.orderId, tx);
    const order = await paymentRepository.findUserOrder(input.orderNumber, userId, tx);
    if (!order) throw new AppError("NOT_FOUND", "Order not found.");
    assertPaymentWindow(order, now);

    const payment = order.payments[0];
    if (!payment || payment.id !== prepared.paymentId) throwInvalidOrderState();
    if (payment.status === PaymentStatus.FAILED) {
      return {
        orderNumber: order.orderNumber,
        orderStatus: OrderStatus.PENDING_PAYMENT,
        paymentStatus: PaymentStatus.FAILED,
      };
    }
    if (payment.status !== PaymentStatus.PENDING) throwInvalidOrderState();

    const updated = await paymentRepository.updatePaymentStatus(
      payment.id,
      PaymentStatus.PENDING,
      PaymentStatus.FAILED,
      tx
    );
    if (updated.count !== 1) throwInvalidOrderState();

    return {
      orderNumber: order.orderNumber,
      orderStatus: OrderStatus.PENDING_PAYMENT,
      paymentStatus: PaymentStatus.FAILED,
    };
  });
}

async function retryPayment(rawInput: unknown): Promise<{
  orderNumber: string;
  paymentInstruction: PaymentInstruction;
}> {
  const { userId } = await requireUser();
  const input = parseInput<RetryPaymentInput>(
    retryPaymentInputSchema,
    rawInput,
    "Invalid payment retry input."
  );
  const now = new Date();
  await orderLifecycleService.expireDueOrders(now, { userId });

  return withTransaction(async (tx) => {
    await paymentRepository.lockOrderByNumber(input.orderNumber, tx);
    const order = await paymentRepository.findUserOrder(input.orderNumber, userId, tx);
    if (!order) throw new AppError("NOT_FOUND", "Order not found.");
    assertPaymentWindow(order, now);

    const currentPayment = order.payments[0];
    if (!currentPayment) {
      throw new AppError("INTERNAL_ERROR", "Order payment record is missing.");
    }

    await paymentRepository.expirePendingPayments(order.id, tx);
    const payment = await createPendingPayment(tx, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      method: input.paymentMethod ?? currentPayment.method,
      amount: order.total,
    });
    return {
      orderNumber: order.orderNumber,
      paymentInstruction: {
        ...payment,
        expiresAt: order.expiresAt.toISOString(),
      },
    };
  });
}

export const paymentService = {
  createPendingPayment,
  markPaid,
  simulatePayment,
  retryPayment,
};
