import "server-only";

import { OrderActorType, OrderStatus } from "@prisma/client";

import { requireUser } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { orderRepository } from "@/server/repositories/order.repository";
import { paymentRepository } from "@/server/repositories/payment.repository";
import { inventoryService } from "@/server/services/inventory.service";
import { cancelMyOrderInputSchema, type CancelMyOrderInput } from "@/validators/order.schema";

const EXPIRY_BATCH_SIZE = 100;
const DEFAULT_CANCELLATION_REASON = "Cancelled by customer.";
const EXPIRY_REASON = "Payment window expired.";

function parseCancelInput(rawInput: unknown): CancelMyOrderInput {
  const parsed = cancelMyOrderInputSchema.safeParse(rawInput);
  if (parsed.success) return parsed.data;

  const fieldErrors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) fieldErrors[field] = messages;
  }
  throw new AppError(
    "VALIDATION_ERROR",
    parsed.error.issues[0]?.message ?? "Invalid order cancellation input.",
    { ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}) }
  );
}

function throwOrderStateError(order: { status: OrderStatus } | null): never {
  if (!order) throw new AppError("NOT_FOUND", "Order not found.");
  throw new AppError("INVALID_STATE_TRANSITION", "This order can no longer be cancelled.");
}

function sortInventoryItems<T extends { variantId: string }>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    a.variantId < b.variantId ? -1 : a.variantId > b.variantId ? 1 : 0
  );
}

async function releaseOrderInventory(
  orderId: string,
  orderNumber: string,
  actorUserId: string | null,
  reason: string,
  tx: TransactionClient
): Promise<void> {
  const items = await orderRepository.findOrderInventoryItems(orderId, tx);
  for (const item of sortInventoryItems(items)) {
    await inventoryService.release(tx, {
      variantId: item.variantId,
      orderId,
      actorUserId,
      quantity: item.quantity,
      reason: `${reason} (${orderNumber})`,
    });
  }
}

async function cancelOrderTransaction(
  input: CancelMyOrderInput,
  userId: string
): Promise<{ orderNumber: string; status: "CANCELLED" }> {
  return withTransaction(async (tx) => {
    const order = await orderRepository.findUserOrder(input.orderNumber, userId, tx);
    if (!order) throwOrderStateError(null);
    if (order.status !== OrderStatus.PENDING_PAYMENT) throwOrderStateError(order);

    const reason = input.reason ?? DEFAULT_CANCELLATION_REASON;
    const updated = await orderRepository.cancelPendingOrder(order.id, userId, reason, tx);
    if (updated.count !== 1) {
      throwOrderStateError(await orderRepository.findUserOrder(input.orderNumber, userId, tx));
    }

    await paymentRepository.failPendingPayments(order.id, tx);
    if (!(await paymentRepository.hasPayments(order.id, tx))) {
      throw new AppError("INTERNAL_ERROR", "Pending order payment record is missing.");
    }
    await releaseOrderInventory(order.id, order.orderNumber, userId, reason, tx);
    await orderRepository.createStatusHistory(
      {
        orderId: order.id,
        fromStatus: OrderStatus.PENDING_PAYMENT,
        toStatus: OrderStatus.CANCELLED,
        actorUserId: userId,
        actorType: OrderActorType.CUSTOMER,
        reason,
      },
      tx
    );
    return { orderNumber: order.orderNumber, status: "CANCELLED" };
  });
}

async function expireOneOrder(orderId: string, now: Date): Promise<boolean> {
  return withTransaction(async (tx) => {
    const updated = await orderRepository.expirePendingOrder(orderId, now, tx);
    if (updated.count === 0) return false;

    const order = await orderRepository.findOrderNumberById(orderId, tx);
    if (!order) throw new AppError("NOT_FOUND", "Order not found.");
    await paymentRepository.expireUnsettledPayments(orderId, tx);
    if (!(await paymentRepository.hasPayments(orderId, tx))) {
      throw new AppError("INTERNAL_ERROR", "Pending order payment record is missing.");
    }
    await releaseOrderInventory(orderId, order.orderNumber, null, EXPIRY_REASON, tx);
    await orderRepository.createStatusHistory(
      {
        orderId,
        fromStatus: OrderStatus.PENDING_PAYMENT,
        toStatus: OrderStatus.EXPIRED,
        actorUserId: null,
        actorType: OrderActorType.SYSTEM,
        reason: EXPIRY_REASON,
      },
      tx
    );
    return true;
  });
}

async function expireBatch(
  dueOrders: Array<{ id: string }>,
  now: Date
): Promise<{ expiredCount: number }> {
  let expiredCount = 0;
  const failures: unknown[] = [];
  for (const order of dueOrders) {
    try {
      if (await expireOneOrder(order.id, now)) expiredCount += 1;
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length > 0) {
    throw new AppError("INTERNAL_ERROR", "One or more due orders could not be expired.", {
      cause: failures[0],
    });
  }
  return { expiredCount };
}

export const orderLifecycleService = {
  async cancelMyOrder(rawInput: unknown): Promise<{ orderNumber: string; status: "CANCELLED" }> {
    const { userId } = await requireUser();
    return cancelOrderTransaction(parseCancelInput(rawInput), userId);
  },

  async expireDueOrders(
    now = new Date(),
    options?: { userId?: string }
  ): Promise<{ expiredCount: number }> {
    const dueOrders = await orderRepository.findDueOrders(now, options?.userId, EXPIRY_BATCH_SIZE);
    return expireBatch(dueOrders, now);
  },
};
