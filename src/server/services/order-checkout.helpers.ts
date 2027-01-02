import "server-only";

import { Prisma, ProductStatus } from "@prisma/client";

import { calculateTotals, formatOrderNumber, orderPeriod } from "@/models/domain/orderRules";
import { shippingCostFor } from "@/models/domain/storeSettingsRules";
import type { ShippingSettingsDTO } from "@/models/types/store-settings";
import type { TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { cartRepository } from "@/server/repositories/cart.repository";
import {
  orderRepository,
  type OrderItemSnapshotInput,
  type OrderResultRecord,
} from "@/server/repositories/order.repository";
import { inventoryService } from "@/server/services/inventory.service";
import type { PlaceOrderInput } from "@/validators/checkout.schema";

const MAX_PENDING_ORDERS = 3;
const PENDING_ORDER_LIFETIME_MS = 24 * 60 * 60 * 1000;

export type CartWithItems = NonNullable<
  Awaited<ReturnType<typeof cartRepository.findCartWithItems>>
>;
type CartItemRecord = CartWithItems["items"][number];

export interface PlaceOrderResult {
  orderNumber: string;
  paymentInstruction: {
    method: PlaceOrderInput["paymentMethod"];
    amount: number;
    expiresAt: string;
  };
}

export function toPlaceOrderResult(order: OrderResultRecord): PlaceOrderResult {
  const payment = order.payments[0];
  if (!payment) {
    throw new AppError("INTERNAL_ERROR", "Order payment record is missing.");
  }

  return {
    orderNumber: order.orderNumber,
    paymentInstruction: {
      method: payment.method,
      amount: payment.amount,
      expiresAt: order.expiresAt.toISOString(),
    },
  };
}

export function isIdempotencyKeyUniqueViolation(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  const fields = Array.isArray(target) ? target.map(String) : [String(target ?? "")];
  return (
    fields.some((field) => field.includes("userId")) &&
    fields.some((field) => field.includes("idempotencyKey"))
  );
}

export async function getOrderableCart(
  userId: string,
  tx: TransactionClient
): Promise<CartWithItems> {
  const cart = await cartRepository.findCartWithItems(userId, tx);
  if (!cart || cart.items.length === 0) {
    throw new AppError("CONFLICT", "Cannot place an order with an empty cart.");
  }
  if (cart.items.some((item) => item.variant.product.status !== ProductStatus.ACTIVE)) {
    throw new AppError("CONFLICT", "One or more cart items are no longer available.");
  }

  const pendingCount = await orderRepository.countPendingByUserId(userId, tx);
  if (pendingCount >= MAX_PENDING_ORDERS) {
    throw new AppError("PENDING_ORDER_LIMIT", "You already have three pending orders.");
  }

  return cart;
}

function toOrderItems(items: CartItemRecord[]): OrderItemSnapshotInput[] {
  return items.map((item) => ({
    variantId: item.variantId,
    productId: item.variant.productId,
    nameSnapshot: item.variant.product.name,
    colorSnapshot: item.variant.color.name,
    sizeSnapshot: item.variant.size,
    unitPrice: item.variant.product.price,
    quantity: item.quantity,
  }));
}

export function calculateOrderTotals(
  input: PlaceOrderInput,
  cart: CartWithItems,
  shipping: ShippingSettingsDTO
) {
  const items = toOrderItems(cart.items);
  const shippingCost = shippingCostFor(input.shippingId, shipping);
  return { items, totals: calculateTotals(items, shippingCost) };
}

function toShippingAddress(input: PlaceOrderInput): Prisma.InputJsonObject {
  const { checkout } = input;
  return {
    recipientName: checkout.recipientName,
    email: checkout.email,
    phone: checkout.phone,
    street: checkout.street,
    ...(checkout.apartment ? { apartment: checkout.apartment } : {}),
    city: checkout.city,
    province: checkout.province,
    postalCode: checkout.postalCode,
    ...(checkout.notes ? { notes: checkout.notes } : {}),
  };
}

export async function reserveOrderItems(
  userId: string,
  orderId: string,
  items: OrderItemSnapshotInput[],
  orderNumber: string,
  tx: TransactionClient
): Promise<void> {
  const orderedItems = [...items].sort((a, b) =>
    a.variantId < b.variantId ? -1 : a.variantId > b.variantId ? 1 : 0
  );
  for (const item of orderedItems) {
    await inventoryService.reserve(tx, {
      variantId: item.variantId,
      orderId,
      actorUserId: userId,
      quantity: item.quantity,
      reason: `Reserved for order ${orderNumber}.`,
    });
  }
}

export async function createOrderRecord(
  userId: string,
  input: PlaceOrderInput,
  items: OrderItemSnapshotInput[],
  totals: ReturnType<typeof calculateTotals>,
  tx: TransactionClient
): Promise<OrderResultRecord> {
  const now = new Date();
  const period = orderPeriod(now);
  const sequence = await orderRepository.incrementSequence(period, tx);
  const orderNumber = formatOrderNumber(period, sequence);
  return orderRepository.createPendingOrder(
    {
      orderNumber,
      userId,
      idempotencyKey: input.idempotencyKey,
      subtotal: totals.subtotal,
      shippingCost: totals.shippingCost,
      total: totals.total,
      shippingMethod: input.shippingId,
      shippingAddress: toShippingAddress(input),
      expiresAt: new Date(now.getTime() + PENDING_ORDER_LIFETIME_MS),
      items,
    },
    tx
  );
}

export async function syncCheckoutCart(
  userId: string,
  items: NonNullable<PlaceOrderInput["cartItems"]>,
  tx: TransactionClient
): Promise<void> {
  const seenVariantIds = new Set<string>();
  for (const item of items) {
    if (seenVariantIds.has(item.variantId)) {
      throw new AppError("VALIDATION_ERROR", "Checkout contains duplicate product variants.");
    }
    seenVariantIds.add(item.variantId);

    const variant = await cartRepository.findVariantForCart(item.variantId, tx);
    if (!variant || variant.product.status !== ProductStatus.ACTIVE) {
      throw new AppError("CONFLICT", "One or more checkout items are no longer available.");
    }
    if (item.quantity > variant.stock) {
      throw new AppError("OUT_OF_STOCK", "Requested quantity exceeds available stock.");
    }
  }

  const cart = await cartRepository.getOrCreateCartByUserId(userId, tx);
  await cartRepository.clearItemsByUserId(userId, tx);
  for (const item of items) {
    await cartRepository.upsertItem(cart.id, item.variantId, item.quantity, tx);
  }
}
