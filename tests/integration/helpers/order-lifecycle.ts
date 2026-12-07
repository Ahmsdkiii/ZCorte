import { InventoryMovementType, ProductStatus } from "@prisma/client";
import { expect } from "vitest";

import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { cartRepository } from "@/server/repositories/cart.repository";
import { orderService } from "@/server/services/order.service";
import type { PlaceOrderInput } from "@/validators/checkout.schema";
import {
  createTestVariant,
  TEST_RUN_PREFIX,
  type TestUserRecord,
  type TestVariantRecord,
} from "./test-data";

const CHECKOUT = {
  recipientName: "Lifecycle Test",
  email: "lifecycle@test.local",
  phone: "08123456789",
  street: "123 Testing Street",
  city: "Bandung",
  province: "West Java",
  postalCode: "40123",
};

let inputSequence = 0;
const createdVariantIds: string[] = [];

export function createOrderInput(): PlaceOrderInput {
  inputSequence += 1;
  return {
    checkout: CHECKOUT,
    shippingId: "standard",
    paymentMethod: "VA",
    idempotencyKey: `${TEST_RUN_PREFIX}_lifecycle_${inputSequence}`,
  };
}

export async function createStockedVariant(stock = 5): Promise<TestVariantRecord> {
  const variant = await createTestVariant({ stock, status: ProductStatus.ACTIVE });
  createdVariantIds.push(variant.variantId);
  await prisma.inventoryMovement.create({
    data: {
      variantId: variant.variantId,
      type: InventoryMovementType.INITIAL,
      delta: stock,
      reason: "Test opening stock.",
    },
  });
  return variant;
}

export async function placeTestOrder(
  user: TestUserRecord,
  setCurrentUser: (user: TestUserRecord) => void
) {
  const variant = await createStockedVariant();
  const cart = await cartRepository.getOrCreateCartByUserId(user.userId);
  await cartRepository.upsertItem(cart.id, variant.variantId, 1);
  setCurrentUser(user);
  const result = await orderService.placeOrder(createOrderInput());
  return { variant, orderNumber: result.orderNumber };
}

export async function expectError(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.then(
    () => undefined,
    (caught: unknown) => caught
  );
  expect(error).toBeInstanceOf(AppError);
  if (error instanceof AppError) expect(error.code).toBe(code);
}

export function expectRejectedError(result: PromiseSettledResult<unknown>, code: string): void {
  expect(result.status).toBe("rejected");
  if (result.status === "rejected") {
    expect(result.reason).toBeInstanceOf(AppError);
    if (result.reason instanceof AppError) expect(result.reason.code).toBe(code);
  }
}

export async function deleteOrdersForUsers(userIds: string[]): Promise<void> {
  const orders = await prisma.order.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  const orderIds = orders.map((order) => order.id);
  if (orderIds.length === 0) return;
  await prisma.inventoryMovement.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
}

export async function clearOrderRows(userIds: string[]): Promise<void> {
  await deleteOrdersForUsers(userIds);
  await prisma.cartItem.deleteMany({ where: { cart: { userId: { in: userIds } } } });
}

export async function expectStockLedgerInvariant(variantId: string): Promise<void> {
  const [variant, movements] = await Promise.all([
    prisma.productVariant.findUnique({ where: { id: variantId }, select: { stock: true } }),
    prisma.inventoryMovement.aggregate({ where: { variantId }, _sum: { delta: true } }),
  ]);
  expect(variant?.stock).toBe(movements._sum.delta ?? 0);
}

export async function countReleaseMovements(variantId: string): Promise<number> {
  return prisma.inventoryMovement.count({
    where: { variantId, type: InventoryMovementType.RELEASE },
  });
}

export async function cleanupOrderLifecycleMovements(): Promise<void> {
  if (createdVariantIds.length > 0) {
    await prisma.inventoryMovement.deleteMany({ where: { variantId: { in: createdVariantIds } } });
  }
}
