import "server-only";

import { NotificationType, OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";

import type { TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { getPaymentGateway } from "@/server/integrations/payment/payment-gateway.factory";
import { paymentRepository } from "@/server/repositories/payment.repository";
import { telegramNotificationService } from "@/server/services/telegram-notification.service";
import type { MarkPaidInput } from "@/validators/payment.schema";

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

export interface PaymentNotification {
  orderNumber: string;
  paymentId: string;
  type: (typeof NotificationType)["ORDER_PAID" | "PAYMENT_NEEDS_ATTENTION"];
  expectedAmount: number;
  receivedAmount: number;
}

export function throwInvalidOrderState(): never {
  throw new AppError("INVALID_STATE_TRANSITION", "This order is not awaiting payment.");
}

export function assertPaymentWindow(
  order: { status: OrderStatus; expiresAt: Date },
  now: Date
): void {
  if (order.status !== OrderStatus.PENDING_PAYMENT || order.expiresAt <= now) {
    throwInvalidOrderState();
  }
}

export async function createPendingPayment(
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

export async function recordNotificationAfterCommit(
  notification: PaymentNotification
): Promise<void> {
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

export async function settlePaymentInTransaction(
  input: MarkPaidInput,
  now: Date,
  tx: TransactionClient
): Promise<{ state: PaymentStateResult; notification: PaymentNotification | null }> {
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
}
