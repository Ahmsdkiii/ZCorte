import "server-only";

import type { ShippingSettingsDTO } from "@/models/types/store-settings";
import { requireUser } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { parseOrThrow } from "@/server/lib/zod-validation";
import { cartRepository } from "@/server/repositories/cart.repository";
import { orderRepository, type OrderResultRecord } from "@/server/repositories/order.repository";
import {
  calculateOrderTotals,
  createOrderRecord,
  getOrderableCart,
  isIdempotencyKeyUniqueViolation,
  reserveOrderItems,
  syncCheckoutCart,
  toPlaceOrderResult,
  type PlaceOrderResult,
} from "@/server/services/order-checkout.helpers";
import { orderLifecycleService } from "@/server/services/order-lifecycle.service";
import { paymentService } from "@/server/services/payment.service";
import { storeSettingsService } from "@/server/services/store-settings.service";
import { placeOrderInputSchema, type PlaceOrderInput } from "@/validators/checkout.schema";

export type { PlaceOrderResult };

async function findExistingOrderOrLock(
  userId: string,
  idempotencyKey: string,
  tx: TransactionClient
): Promise<OrderResultRecord | null> {
  if (!(await orderRepository.lockUserForOrders(userId, tx))) {
    throw new AppError("NOT_FOUND", "Customer account not found.");
  }
  return orderRepository.findByIdempotencyKey(userId, idempotencyKey, tx);
}

async function createOrderInTransaction(
  userId: string,
  input: PlaceOrderInput,
  shipping: ShippingSettingsDTO,
  tx: TransactionClient
): Promise<PlaceOrderResult> {
  const existing = await findExistingOrderOrLock(userId, input.idempotencyKey, tx);
  if (existing) return toPlaceOrderResult(existing);

  if (input.cartItems) await syncCheckoutCart(userId, input.cartItems, tx);

  const cart = await getOrderableCart(userId, tx);
  const { items, totals } = calculateOrderTotals(input, cart, shipping);
  const order = await createOrderRecord(userId, input, items, totals, tx);

  await reserveOrderItems(userId, order.id, items, order.orderNumber, tx);
  await cartRepository.clearItemsByUserId(userId, tx);
  const payment = await paymentService.createPendingPayment(tx, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    method: input.paymentMethod,
    amount: totals.total,
  });

  return {
    orderNumber: order.orderNumber,
    paymentInstruction: {
      ...payment,
      expiresAt: order.expiresAt.toISOString(),
    },
  };
}

export const orderService = {
  ...orderLifecycleService,

  async placeOrder(rawInput: unknown): Promise<PlaceOrderResult> {
    const { userId } = await requireUser();
    const input = parseOrThrow(placeOrderInputSchema, rawInput, "Invalid checkout input.");
    await orderLifecycleService.expireDueOrders(new Date(), { userId });
    const existing = await orderRepository.findByIdempotencyKey(userId, input.idempotencyKey);
    if (existing) return toPlaceOrderResult(existing);

    try {
      return await withTransaction(async (tx) => {
        const shipping = await storeSettingsService.getShippingSettings(tx);
        return createOrderInTransaction(userId, input, shipping, tx);
      });
    } catch (error) {
      if (!isIdempotencyKeyUniqueViolation(error)) throw error;

      const duplicate = await orderRepository.findByIdempotencyKey(userId, input.idempotencyKey);
      if (!duplicate) throw error;
      return toPlaceOrderResult(duplicate);
    }
  },
};
