import { InventoryMovementType, OrderStatus, PaymentStatus, ProductStatus } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { env } from "@/config/env";
import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { cartRepository } from "@/server/repositories/cart.repository";
import { orderService } from "@/server/services/order.service";
import { paymentService } from "@/server/services/payment.service";
import { telegramNotificationService } from "@/server/services/telegram-notification.service";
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
  createTestVariant,
  TEST_RUN_PREFIX,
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
    throw new Error("DATABASE_URL_TEST must be configured for payment integration tests.");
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

function createPlaceOrderInput() {
  inputSequence += 1;
  return {
    checkout: {
      recipientName: "Payment Test Customer",
      email: "payment@test.local",
      phone: "08123456789",
      street: "123 Payment Test Street",
      city: "Bandung",
      province: "West Java",
      postalCode: "40123",
    },
    shippingId: "standard" as const,
    paymentMethod: "VA" as const,
    idempotencyKey: `${TEST_RUN_PREFIX}_payment_${inputSequence}`,
  };
}

async function createVariant(stock = 5) {
  const variant = await createTestVariant({ stock, status: ProductStatus.ACTIVE });
  createdVariantIds.push(variant.variantId);
  await prisma.inventoryMovement.create({
    data: {
      variantId: variant.variantId,
      type: InventoryMovementType.INITIAL,
      delta: stock,
      reason: "Payment test opening stock.",
    },
  });
  return variant;
}

describe.skipIf(process.env.NODE_ENV === "production")("payment service integration", () => {
  beforeAll(async () => {
    userA = await createUser("payment_a");
    userB = await createUser("payment_b");
  });

  beforeEach(async () => {
    setCurrentUser(userA);
    await clearOrderRows([userA.userId, userB.userId]);
  });

  afterAll(async () => {
    if (userA && userB) await deleteOrdersForUsers([userA.userId, userB.userId]);
    if (createdVariantIds.length > 0) {
      await prisma.inventoryMovement.deleteMany({
        where: { variantId: { in: createdVariantIds } },
      });
    }
    await cleanupOrderLifecycleMovements();
    await cleanupUsers();
  });

  it("settles a matching payment once without changing reserved inventory", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);
    const beforeStock = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variant.variantId },
      select: { stock: true },
    });

    const result = await paymentService.simulatePayment({ orderNumber, outcome: "success" });
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      include: { payments: true, statusHistory: true },
    });
    const paidHistory = order.statusHistory.filter((entry) => entry.toStatus === OrderStatus.PAID);
    const afterStock = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variant.variantId },
      select: { stock: true },
    });

    expect(result).toMatchObject({
      orderNumber,
      orderStatus: OrderStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
    });
    expect(order.paidAt).not.toBeNull();
    expect(order.payments[0]?.paidAt).not.toBeNull();
    expect(paidHistory).toHaveLength(1);
    expect(afterStock.stock).toBe(beforeStock.stock);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("keeps the order pending after failure and creates a new gateway payment on retry", async () => {
    const { orderNumber } = await placeTestOrder(userA, setCurrentUser);

    await paymentService.simulatePayment({ orderNumber, outcome: "failure" });
    const retry = await paymentService.retryPayment({ orderNumber });
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      include: { payments: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] } },
    });

    expect(retry.paymentInstruction).toMatchObject({ method: "VA", amount: order.total });
    expect(order.status).toBe(OrderStatus.PENDING_PAYMENT);
    expect(order.payments).toHaveLength(2);
    expect(order.payments[0]?.status).toBe(PaymentStatus.PENDING);
    expect(order.payments[0]?.provider).toBe("simulated");
    expect(order.payments[0]?.providerRef).not.toBe(order.payments[1]?.providerRef);
    expect(order.payments[1]?.status).toBe(PaymentStatus.FAILED);
  });

  it("treats a repeated successful payment as idempotent", async () => {
    const { orderNumber } = await placeTestOrder(userA, setCurrentUser);

    const results = await Promise.all([
      paymentService.simulatePayment({ orderNumber, outcome: "success" }),
      paymentService.simulatePayment({ orderNumber, outcome: "success" }),
    ]);
    const paidHistoryCount = await prisma.orderStatusHistory.count({
      where: { order: { orderNumber }, toStatus: OrderStatus.PAID },
    });

    expect(results).toHaveLength(2);
    expect(results.every((result) => result.paymentStatus === PaymentStatus.PAID)).toBe(true);
    expect(paidHistoryCount).toBe(1);
  });

  it("does not allow another customer to simulate payment", async () => {
    const { orderNumber } = await placeTestOrder(userA, setCurrentUser);
    setCurrentUser(userB);

    await expectError(
      paymentService.simulatePayment({ orderNumber, outcome: "success" }),
      "NOT_FOUND"
    );
    expect(
      await prisma.order.findUniqueOrThrow({ where: { orderNumber }, select: { status: true } })
    ).toMatchObject({ status: OrderStatus.PENDING_PAYMENT });
  });

  it("marks a mismatched settlement for attention without paying the order", async () => {
    const { orderNumber } = await placeTestOrder(userA, setCurrentUser);
    const payment = await prisma.payment.findFirstOrThrow({
      where: { order: { orderNumber } },
      select: { providerRef: true, amount: true },
    });
    if (!payment.providerRef) throw new Error("Test payment provider reference is missing.");

    const result = await paymentService.markPaid({
      providerRef: payment.providerRef,
      amount: payment.amount + 1,
      actorUserId: userA.userId,
    });
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      include: { payments: true },
    });

    expect(result).toMatchObject({
      orderStatus: OrderStatus.PENDING_PAYMENT,
      paymentStatus: PaymentStatus.NEEDS_ATTENTION,
    });
    expect(order.status).toBe(OrderStatus.PENDING_PAYMENT);
    expect(order.payments[0]?.status).toBe(PaymentStatus.NEEDS_ATTENTION);
  });

  it("keeps a committed payment when recording its notification fails", async () => {
    const { orderNumber } = await placeTestOrder(userA, setCurrentUser);
    const notificationSpy = vi
      .spyOn(telegramNotificationService, "recordPaymentNotification")
      .mockRejectedValueOnce(new Error("notification storage unavailable"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      await paymentService.simulatePayment({ orderNumber, outcome: "success" });
    } finally {
      notificationSpy.mockRestore();
      errorSpy.mockRestore();
    }

    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      select: { status: true, paidAt: true },
    });
    expect(order.status).toBe(OrderStatus.PAID);
    expect(order.paidAt).not.toBeNull();
  });

  it("serializes concurrent retries and leaves one pending payment", async () => {
    const { orderNumber } = await placeTestOrder(userA, setCurrentUser);

    await Promise.all([
      paymentService.retryPayment({ orderNumber }),
      paymentService.retryPayment({ orderNumber }),
    ]);
    const pendingCount = await prisma.payment.count({
      where: { order: { orderNumber }, status: PaymentStatus.PENDING },
    });

    expect(pendingCount).toBe(1);
  });

  it("expires an overdue order before payment or retry and releases stock once", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);
    await prisma.order.update({
      where: { orderNumber },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    await expectError(
      paymentService.simulatePayment({ orderNumber, outcome: "success" }),
      "INVALID_STATE_TRANSITION"
    );
    await expectError(paymentService.retryPayment({ orderNumber }), "INVALID_STATE_TRANSITION");

    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      include: { payments: true },
    });
    expect(order.status).toBe(OrderStatus.EXPIRED);
    expect(order.payments[0]?.status).toBe(PaymentStatus.EXPIRED);
    expect(await countReleaseMovements(variant.variantId)).toBe(1);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("rejects retry for paid and cancelled orders", async () => {
    const paidOrder = await placeTestOrder(userA, setCurrentUser);
    await paymentService.simulatePayment({
      orderNumber: paidOrder.orderNumber,
      outcome: "success",
    });
    await expectError(
      paymentService.retryPayment({ orderNumber: paidOrder.orderNumber }),
      "INVALID_STATE_TRANSITION"
    );

    const cancelledOrder = await placeTestOrder(userA, setCurrentUser);
    await orderService.cancelMyOrder({ orderNumber: cancelledOrder.orderNumber });
    await expectError(
      paymentService.retryPayment({ orderNumber: cancelledOrder.orderNumber }),
      "INVALID_STATE_TRANSITION"
    );
  });

  it("rejects simulation outside simulated mode", async () => {
    const { orderNumber } = await placeTestOrder(userA, setCurrentUser);
    const originalMode = env.PAYMENT_MODE;
    env.PAYMENT_MODE = "sandbox";

    try {
      await expectError(
        paymentService.simulatePayment({ orderNumber, outcome: "success" }),
        "FORBIDDEN"
      );
    } finally {
      env.PAYMENT_MODE = originalMode;
    }

    expect(
      await prisma.order.findUniqueOrThrow({ where: { orderNumber }, select: { status: true } })
    ).toMatchObject({ status: OrderStatus.PENDING_PAYMENT });
  });

  it("allows checkout variant snapshots to sync from the bag before placing an order", async () => {
    const variant = await createVariant();
    const result = await orderService.placeOrder({
      ...createPlaceOrderInput(),
      cartItems: [{ variantId: variant.variantId, quantity: 2 }],
    });
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: result.orderNumber },
      include: { items: true, payments: true },
    });
    const cart = await cartRepository.findCartWithItems(userA.userId);

    expect(order.items).toHaveLength(1);
    expect(order.items[0]?.quantity).toBe(2);
    expect(order.payments[0]?.status).toBe(PaymentStatus.PENDING);
    expect(cart?.items).toHaveLength(0);
    await expectStockLedgerInvariant(variant.variantId);
  });

  it("allows only payment or cancellation to win when they race", async () => {
    const { variant, orderNumber } = await placeTestOrder(userA, setCurrentUser);

    const results = await Promise.allSettled([
      paymentService.simulatePayment({ orderNumber, outcome: "success" }),
      orderService.cancelMyOrder({ orderNumber }),
    ]);
    const order = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    const releaseCount = await countReleaseMovements(variant.variantId);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    if (rejected) expectRejectedError(rejected, "INVALID_STATE_TRANSITION");
    expect([OrderStatus.PAID, OrderStatus.CANCELLED]).toContain(order.status);
    expect(releaseCount).toBe(order.status === OrderStatus.CANCELLED ? 1 : 0);
    await expectStockLedgerInvariant(variant.variantId);
  });
});
