import { OrderStatus, PaymentStatus } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { orderService } from "@/server/services/order.service";
import {
  cleanupOrderLifecycleMovements,
  clearOrderRows,
  countReleaseMovements,
  deleteOrdersForUsers,
  expectError,
  expectRejectedError,
  expectStockLedgerInvariant,
  placeTestOrder,
} from "./helpers/order-lifecycle";
import {
  cleanupTestData as cleanupUsers,
  createTestUser as createUser,
  type TestUserRecord,
} from "./helpers/test-data";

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

let userA: TestUserRecord;
let userB: TestUserRecord;

function setCurrentUser(user: TestUserRecord): void {
  mockAuthState.currentUser = {
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

describe.skipIf(process.env.NODE_ENV === "production")("order lifecycle integration", () => {
  beforeAll(async () => {
    userA = await createUser("order_lifecycle_a");
    userB = await createUser("order_lifecycle_b");
  });

  beforeEach(async () => {
    setCurrentUser(userA);
    await clearOrderRows([userA.userId, userB.userId]);
  });

  afterAll(async () => {
    if (userA && userB) await deleteOrdersForUsers([userA.userId, userB.userId]);
    await cleanupOrderLifecycleMovements();
    await cleanupUsers();
  });

  it("cancels a pending order and releases stock with customer history", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);
    expect(await orderService.cancelMyOrder({ orderNumber })).toEqual({
      orderNumber,
      status: "CANCELLED",
    });
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      include: { payments: true, statusHistory: true },
    });
    expect(order.status).toBe(OrderStatus.CANCELLED);
    expect(order.payments[0]?.status).toBe(PaymentStatus.FAILED);
    expect(order.statusHistory.at(-1)).toMatchObject({
      actorType: "CUSTOMER",
      fromStatus: OrderStatus.PENDING_PAYMENT,
      toStatus: OrderStatus.CANCELLED,
    });
    expect(await countReleaseMovements(variant.variantId)).toBe(1);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("does not reveal or cancel another customer's order", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);
    setCurrentUser(userB);
    await expectError(orderService.cancelMyOrder({ orderNumber }), "NOT_FOUND");
    expect(await countReleaseMovements(variant.variantId)).toBe(0);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("rejects cancellation after the order is paid", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      select: { id: true },
    });
    await prisma.order.update({ where: { id: order.id }, data: { status: OrderStatus.PAID } });
    await prisma.payment.updateMany({
      where: { orderId: order.id },
      data: { status: PaymentStatus.PAID },
    });
    await expectError(orderService.cancelMyOrder({ orderNumber }), "INVALID_STATE_TRANSITION");
    expect(await countReleaseMovements(variant.variantId)).toBe(0);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("rejects repeat cancellation without releasing stock twice", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);
    await orderService.cancelMyOrder({ orderNumber });
    await expectError(orderService.cancelMyOrder({ orderNumber }), "INVALID_STATE_TRANSITION");
    expect(await countReleaseMovements(variant.variantId)).toBe(1);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("expires due orders once and leaves future orders pending", async () => {
    const due = await placeTestOrder(userA, setCurrentUser);
    await prisma.order.update({
      where: { orderNumber: due.orderNumber },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    const future = await placeTestOrder(userB, setCurrentUser);
    expect(await orderService.expireDueOrders()).toEqual({ expiredCount: 1 });
    expect(await orderService.expireDueOrders()).toEqual({ expiredCount: 0 });
    const expired = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: due.orderNumber },
      include: { payments: true, statusHistory: true },
    });
    const pending = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: future.orderNumber },
    });
    expect(expired.status).toBe(OrderStatus.EXPIRED);
    expect(expired.payments[0]?.status).toBe(PaymentStatus.EXPIRED);
    expect(expired.statusHistory.at(-1)).toMatchObject({
      actorType: "SYSTEM",
      actorUserId: null,
      reason: "Payment window expired.",
    });
    expect(pending.status).toBe(OrderStatus.PENDING_PAYMENT);
    expect(await countReleaseMovements(due.variant.variantId)).toBe(1);
    expect(await countReleaseMovements(future.variant.variantId)).toBe(0);
    await expectStockLedgerInvariant(due.variant.variantId);
    await expectStockLedgerInvariant(future.variant.variantId);
  });

  it("serializes cancellation and expiry so inventory is released only once", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);
    await prisma.order.update({
      where: { orderNumber },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    const results = await Promise.allSettled([
      orderService.cancelMyOrder({ orderNumber }),
      orderService.expireDueOrders(),
    ]);
    expect(results[1]?.status).toBe("fulfilled");
    if (results[0]?.status === "rejected") {
      expectRejectedError(results[0], "INVALID_STATE_TRANSITION");
    }
    const order = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect([OrderStatus.CANCELLED, OrderStatus.EXPIRED]).toContain(order.status);
    expect(await countReleaseMovements(variant.variantId)).toBe(1);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("expires three pending orders lazily before placing a new order", async () => {
    const oldOrders: Array<Awaited<ReturnType<typeof placeTestOrder>>> = [];
    for (let index = 0; index < 3; index += 1) {
      const placed = await placeTestOrder(userA, setCurrentUser);
      oldOrders.push(placed);
    }
    for (const placed of oldOrders) {
      await prisma.order.update({
        where: { orderNumber: placed.orderNumber },
        data: { expiresAt: new Date(Date.now() - 1_000) },
      });
    }

    const newOrder = await placeTestOrder(userA, setCurrentUser);
    const oldRecords = await prisma.order.findMany({
      where: { orderNumber: { in: oldOrders.map((order) => order.orderNumber) } },
      select: { status: true },
    });
    expect(oldRecords).toHaveLength(3);
    expect(oldRecords.every((order) => order.status === OrderStatus.EXPIRED)).toBe(true);
    const newRecord = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: newOrder.orderNumber },
    });
    expect(newRecord.status).toBe(OrderStatus.PENDING_PAYMENT);
    for (const order of [...oldOrders, newOrder]) {
      await expectStockLedgerInvariant(order.variant.variantId);
    }
  });
});
