import "server-only";

import { OrderStatus, PaymentStatus } from "@prisma/client";

import { env } from "@/config/env";
import { requireUser } from "@/server/auth/guards";
import { withTransaction } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { parseOrThrow } from "@/server/lib/zod-validation";
import { paymentRepository } from "@/server/repositories/payment.repository";
import { orderLifecycleService } from "@/server/services/order-lifecycle.service";
import { getSimulatedPaymentGateway } from "@/server/integrations/payment/payment-gateway.factory";
import {
  assertPaymentWindow,
  createPendingPayment,
  recordNotificationAfterCommit,
  settlePaymentInTransaction,
  throwInvalidOrderState,
  type PaymentInstruction,
  type PaymentStateResult,
} from "@/server/services/payment-settlement.helpers";
import {
  markPaidInputSchema,
  retryPaymentInputSchema,
  simulatePaymentInputSchema,
} from "@/validators/payment.schema";

export type { PaymentInstruction, PaymentStateResult };

async function markPaid(rawInput: unknown): Promise<PaymentStateResult> {
  const input = parseOrThrow(markPaidInputSchema, rawInput, "Invalid payment settlement input.");
  const now = new Date();
  const providerOwner = await paymentRepository.findProviderOwner(input.providerRef);
  if (!providerOwner) throw new AppError("NOT_FOUND", "Payment not found.");
  await orderLifecycleService.expireDueOrders(now, { userId: providerOwner.order.userId });

  const result = await withTransaction((tx) => settlePaymentInTransaction(input, now, tx));
  if (result.notification) await recordNotificationAfterCommit(result.notification);
  return result.state;
}

async function recordFailedSimulation(
  orderId: string,
  orderNumber: string,
  userId: string,
  paymentId: string,
  now: Date
): Promise<PaymentStateResult> {
  return withTransaction(async (tx) => {
    await paymentRepository.lockOrderById(orderId, tx);
    const order = await paymentRepository.findUserOrder(orderNumber, userId, tx);
    if (!order) throw new AppError("NOT_FOUND", "Order not found.");
    assertPaymentWindow(order, now);

    const payment = order.payments[0];
    if (!payment || payment.id !== paymentId) throwInvalidOrderState();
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

async function simulatePayment(rawInput: unknown): Promise<PaymentStateResult> {
  const { userId } = await requireUser();
  if (env.PAYMENT_MODE !== "simulated") {
    throw new AppError("FORBIDDEN", "Payment simulation is not enabled.");
  }

  const input = parseOrThrow(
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
      return { kind: "paid" as const, orderNumber: order.orderNumber };
    }
    if (
      input.outcome === "failure" &&
      order.status === OrderStatus.PENDING_PAYMENT &&
      currentPayment?.status === PaymentStatus.FAILED
    ) {
      return { kind: "failed" as const, orderNumber: order.orderNumber };
    }

    assertPaymentWindow(order, now);
    if (!currentPayment || currentPayment.status !== PaymentStatus.PENDING) {
      throwInvalidOrderState();
    }
    if (!currentPayment.providerRef) {
      throw new AppError("INTERNAL_ERROR", "Payment gateway reference is missing.");
    }

    return {
      kind: "pending" as const,
      orderId: order.id,
      paymentId: currentPayment.id,
      providerRef: currentPayment.providerRef,
      amount: currentPayment.amount,
    };
  });

  if (prepared.kind === "paid") {
    return {
      orderNumber: prepared.orderNumber,
      orderStatus: OrderStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
    };
  }
  if (prepared.kind === "failed") {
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

  return recordFailedSimulation(
    prepared.orderId,
    input.orderNumber,
    userId,
    prepared.paymentId,
    now
  );
}

async function retryPayment(rawInput: unknown): Promise<{
  orderNumber: string;
  paymentInstruction: PaymentInstruction;
}> {
  const { userId } = await requireUser();
  const input = parseOrThrow(retryPaymentInputSchema, rawInput, "Invalid payment retry input.");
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
