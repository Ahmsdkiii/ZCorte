import { InventoryMovementType, OrderStatus, ProductStatus } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { cartRepository } from "@/server/repositories/cart.repository";
import { orderService } from "@/server/services/order.service";
import type { PlaceOrderInput } from "@/validators/checkout.schema";
import {
  cleanupTestData,
  createTestUser,
  createTestVariant,
  TEST_RUN_PREFIX,
  type TestUserRecord,
  type TestVariantRecord,
} from "./helpers/test-data";
import {
  restoreStoreSettings,
  setShippingRatesForTest,
  snapshotStoreSettings,
} from "./helpers/store-settings";

const mockAuthState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide both database URLs directly.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for order integration tests.");
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { currentUser: null as AuthContext | null };
});

vi.mock("server-only", () => ({}));

vi.mock("@/server/auth/guards", () => ({
  requireUser: vi.fn(async () => {
    if (!mockAuthState.currentUser) {
      throw new AppError("UNAUTHENTICATED", "Authentication required.");
    }
    return mockAuthState.currentUser;
  }),
}));

const CHECKOUT = {
  recipientName: "Test Customer",
  email: "customer@test.local",
  phone: "08123456789",
  street: "123 Testing Street",
  city: "Bandung",
  province: "West Java",
  postalCode: "40123",
};

let userA: TestUserRecord;
let userB: TestUserRecord;
let inputSequence = 0;
const createdVariantIds: string[] = [];

function setCurrentUser(user: TestUserRecord): void {
  mockAuthState.currentUser = {
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

function createInput(): PlaceOrderInput {
  inputSequence += 1;
  return {
    checkout: CHECKOUT,
    shippingId: "standard",
    paymentMethod: "VA",
    idempotencyKey: `${TEST_RUN_PREFIX}_order_${inputSequence}`,
  };
}

async function createStockedVariant(stock: number, price = 250_000): Promise<TestVariantRecord> {
  const variant = await createTestVariant({ stock, price, status: ProductStatus.ACTIVE });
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

async function addItemToCart(
  user: TestUserRecord,
  variantId: string,
  quantity: number
): Promise<void> {
  const cart = await cartRepository.getOrCreateCartByUserId(user.userId);
  await cartRepository.upsertItem(cart.id, variantId, quantity);
}

async function expectAppErrorCode(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.then(
    () => undefined,
    (caught: unknown) => caught
  );
  expect(error).toBeInstanceOf(AppError);
  if (error instanceof AppError) {
    expect(error.code).toBe(code);
  }
}

async function deleteOrdersForUsers(userIds: string[]): Promise<void> {
  const orders = await prisma.order.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  const orderIds = orders.map((order) => order.id);
  if (orderIds.length === 0) return;

  await prisma.inventoryMovement.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
}

async function clearTestRows(): Promise<void> {
  const userIds = [userA.userId, userB.userId];
  await deleteOrdersForUsers(userIds);
  await prisma.cartItem.deleteMany({ where: { cart: { userId: { in: userIds } } } });
}

async function expectStockLedgerInvariant(variantId: string): Promise<void> {
  const [variant, movements] = await Promise.all([
    prisma.productVariant.findUnique({ where: { id: variantId }, select: { stock: true } }),
    prisma.inventoryMovement.aggregate({
      where: { variantId },
      _sum: { delta: true },
    }),
  ]);
  expect(variant?.stock).toBe(movements._sum.delta ?? 0);
}

async function createPendingOrders(userId: string, count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await prisma.order.create({
      data: {
        orderNumber: `${TEST_RUN_PREFIX}_pending_${Date.now()}_${index}`,
        userId,
        status: OrderStatus.PENDING_PAYMENT,
        subtotal: 0,
        shippingCost: 0,
        total: 0,
        shippingMethod: "standard",
        shippingAddress: {},
        idempotencyKey: `${TEST_RUN_PREFIX}_existing_${index}`,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  }
}

describe.skipIf(process.env.NODE_ENV === "production")(
  "orderService.placeOrder integration",
  () => {
    let settingSnapshot: Awaited<ReturnType<typeof snapshotStoreSettings>> = [];

    beforeAll(async () => {
      settingSnapshot = await snapshotStoreSettings();
      await setShippingRatesForTest({
        standard: 15_000,
        standardEta: "3–5 business days",
        express: 45_000,
        expressEta: "1–2 business days",
      });
      userA = await createTestUser("order_a");
      userB = await createTestUser("order_b");
    });

    beforeEach(async () => {
      setCurrentUser(userA);
      await clearTestRows();
    });

    afterAll(async () => {
      if (userA && userB) {
        await deleteOrdersForUsers([userA.userId, userB.userId]);
      }
      if (createdVariantIds.length > 0) {
        await prisma.inventoryMovement.deleteMany({
          where: { variantId: { in: createdVariantIds } },
        });
      }
      await restoreStoreSettings(settingSnapshot);
      await cleanupTestData();
    });

    it("creates an order from current DB prices, reserves stock, and empties the cart", async () => {
      const variant = await createStockedVariant(5, 200_000);
      await addItemToCart(userA, variant.variantId, 2);
      await prisma.product.update({ where: { id: variant.productId }, data: { price: 275_000 } });

      const result = await orderService.placeOrder(createInput());
      const order = await prisma.order.findUnique({
        where: { orderNumber: result.orderNumber },
        include: { items: true, payments: true, inventoryMovements: true, statusHistory: true },
      });
      const cart = await cartRepository.findCartWithItems(userA.userId);

      expect(result.orderNumber).toMatch(/^ZCT-\d{4}-\d{4}$/);
      expect(order?.subtotal).toBe(550_000);
      expect(order?.shippingCost).toBe(15_000);
      expect(order?.total).toBe(565_000);
      expect(order?.items[0]?.unitPrice).toBe(275_000);
      expect(order?.items[0]?.quantity).toBe(2);
      expect(order?.payments[0]?.status).toBe("PENDING");
      expect(order?.payments[0]?.providerRef?.startsWith(`sim_${result.orderNumber}_`)).toBe(true);
      expect(order?.inventoryMovements[0]?.delta).toBe(-2);
      expect(order?.statusHistory[0]?.toStatus).toBe(OrderStatus.PENDING_PAYMENT);
      expect(result.paymentInstruction).toMatchObject({ method: "VA", amount: 565_000 });
      expect(result.paymentInstruction.expiresAt).toBe(order?.expiresAt.toISOString());
      expect(cart?.items).toHaveLength(0);
      await expectStockLedgerInvariant(variant.variantId);
    });

    it("uses updated shipping rates from StoreSetting for express orders", async () => {
      await setShippingRatesForTest({
        standard: 12_000,
        standardEta: "4–6 business days",
        express: 38_000,
        expressEta: "1–2 business days",
      });
      const variant = await createStockedVariant(3, 100_000);
      await addItemToCart(userA, variant.variantId, 1);

      const result = await orderService.placeOrder({ ...createInput(), shippingId: "express" });
      const order = await prisma.order.findUniqueOrThrow({
        where: { orderNumber: result.orderNumber },
        select: { shippingCost: true, total: true, shippingMethod: true },
      });

      expect(order).toEqual({
        shippingCost: 38_000,
        total: 138_000,
        shippingMethod: "express",
      });
      expect(result.paymentInstruction.amount).toBe(138_000);
    });

    it("returns the existing order for a repeated idempotency key", async () => {
      const variant = await createStockedVariant(4);
      await addItemToCart(userA, variant.variantId, 1);
      const input = createInput();

      const [first, second] = await Promise.all([
        orderService.placeOrder(input),
        orderService.placeOrder(input),
      ]);

      expect(second).toEqual(first);
      expect(await prisma.order.count({ where: { userId: userA.userId } })).toBe(1);
      expect(
        await prisma.inventoryMovement.count({ where: { variantId: variant.variantId } })
      ).toBe(2);
      await expectStockLedgerInvariant(variant.variantId);
    });

    it("rolls back order and movements when stock is insufficient", async () => {
      const variant = await createStockedVariant(1);
      await addItemToCart(userA, variant.variantId, 2);

      await expectAppErrorCode(orderService.placeOrder(createInput()), "OUT_OF_STOCK");

      expect(await prisma.order.count({ where: { userId: userA.userId } })).toBe(0);
      expect(
        await prisma.inventoryMovement.count({
          where: { variantId: variant.variantId, type: InventoryMovementType.RESERVE },
        })
      ).toBe(0);
      expect(await prisma.cartItem.count({ where: { cart: { userId: userA.userId } } })).toBe(1);
      await expectStockLedgerInvariant(variant.variantId);
    });

    it("allows only one parallel order for the last unit", async () => {
      const variant = await createStockedVariant(1);
      await addItemToCart(userA, variant.variantId, 1);
      await addItemToCart(userB, variant.variantId, 1);
      const firstInput = createInput();
      const secondInput = createInput();

      setCurrentUser(userA);
      const first = orderService.placeOrder(firstInput);
      setCurrentUser(userB);
      const second = orderService.placeOrder(secondInput);
      const results = await Promise.allSettled([first, second]);

      expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
      expect(
        await prisma.order.count({ where: { userId: { in: [userA.userId, userB.userId] } } })
      ).toBe(1);
      expect(
        await prisma.inventoryMovement.count({
          where: { variantId: variant.variantId, type: InventoryMovementType.RESERVE },
        })
      ).toBe(1);
      await expectStockLedgerInvariant(variant.variantId);
    });

    it("rejects a fourth pending order without reserving stock", async () => {
      const variant = await createStockedVariant(5);
      await addItemToCart(userA, variant.variantId, 1);
      await createPendingOrders(userA.userId, 3);

      await expectAppErrorCode(orderService.placeOrder(createInput()), "PENDING_ORDER_LIMIT");

      expect(await prisma.order.count({ where: { userId: userA.userId } })).toBe(3);
      expect(
        await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.variantId } })
      ).toMatchObject({
        stock: 5,
      });
      await expectStockLedgerInvariant(variant.variantId);
    });

    it("keeps ProductVariant.stock equal to the sum of its inventory movements", async () => {
      const variant = await createStockedVariant(6);
      await addItemToCart(userA, variant.variantId, 2);

      await orderService.placeOrder(createInput());

      await expectStockLedgerInvariant(variant.variantId);
    });
  }
);
