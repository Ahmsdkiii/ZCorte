import "server-only";

import { OrderStatus, Prisma, ProductStatus } from "@prisma/client";

import { calculateTotals, formatOrderNumber, orderPeriod } from "@/models/domain/orderRules";
import { shippingCostFor } from "@/models/domain/storeSettingsRules";
import type { ShippingSettingsDTO } from "@/models/types/store-settings";
import { requireUser } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { cartRepository } from "@/server/repositories/cart.repository";
import {
  orderRepository,
  type OrderItemSnapshotInput,
  type OrderResultRecord,
} from "@/server/repositories/order.repository";
import { inventoryService } from "@/server/services/inventory.service";
import { orderLifecycleService } from "@/server/services/order-lifecycle.service";
import { paymentService } from "@/server/services/payment.service";
import { storeSettingsService } from "@/server/services/store-settings.service";
import { placeOrderInputSchema, type PlaceOrderInput } from "@/validators/checkout.schema";

const MAX_PENDING_ORDERS = 3;
const PENDING_ORDER_LIFETIME_MS = 24 * 60 * 60 * 1000;

type CartWithItems = NonNullable<Awaited<ReturnType<typeof cartRepository.findCartWithItems>>>;
type CartItemRecord = CartWithItems["items"][number];

export interface PlaceOrderResult {
  orderNumber: string;
  paymentInstruction: {
    method: PlaceOrderInput["paymentMethod"];
    amount: number;
    expiresAt: string;
  };
}

function parseInput(rawInput: unknown): PlaceOrderInput {
  const parsed = placeOrderInputSchema.safeParse(rawInput);
  if (parsed.success) return parsed.data;

  const fieldErrors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[field] = messages;
    }
  }
  throw new AppError(
    "VALIDATION_ERROR",
    parsed.error.issues[0]?.message ?? "Invalid checkout input.",
    { ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}) }
  );
}

function toPlaceOrderResult(order: OrderResultRecord): PlaceOrderResult {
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

function isIdempotencyKeyUniqueViolation(error: unknown): boolean {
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

function assertCartAvailable(cart: CartWithItems): void {
  if (cart.items.some((item) => item.variant.product.status !== ProductStatus.ACTIVE)) {
    throw new AppError("CONFLICT", "One or more cart items are no longer available.");
  }
}

async function getOrderableCart(userId: string, tx: TransactionClient): Promise<CartWithItems> {
  const cart = await cartRepository.findCartWithItems(userId, tx);
  if (!cart || cart.items.length === 0) {
    throw new AppError("CONFLICT", "Cannot place an order with an empty cart.");
  }
  assertCartAvailable(cart);

  const pendingCount = await orderRepository.countPendingByUserId(userId, tx);
  if (pendingCount >= MAX_PENDING_ORDERS) {
    throw new AppError("PENDING_ORDER_LIMIT", "You already have three pending orders.");
  }

  return cart;
}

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

function calculateOrderTotals(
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

async function reserveOrderItems(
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

async function createOrderRecord(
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

async function syncCheckoutCart(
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
    const input = parseInput(rawInput);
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
