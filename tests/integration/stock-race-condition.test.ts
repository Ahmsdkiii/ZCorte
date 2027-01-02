import { InventoryMovementType, OrderStatus, ProductStatus, Role } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { cartRepository } from "@/server/repositories/cart.repository";
import { inventoryService } from "@/server/services/inventory.service";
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

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // Environment may be supplied directly by the runner.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for race condition tests.");
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { currentUser: null as AuthContext | null };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guards", () => ({
  requireUser: vi.fn(async () => {
    if (!authState.currentUser) throw new Error("UNAUTHENTICATED");
    return authState.currentUser;
  }),
  requireRole: vi.fn(async (role: Role) => {
    if (!authState.currentUser || authState.currentUser.role !== role) {
      throw new Error("FORBIDDEN");
    }
    return authState.currentUser;
  }),
}));

const CHECKOUT = {
  recipientName: "Race Test Buyer",
  email: "race@test.local",
  phone: "08123456789",
  street: "Jl. Race Test No. 1",
  city: "Bandung",
  province: "West Java",
  postalCode: "40123",
};

const users: TestUserRecord[] = [];
const variantIds: string[] = [];
let seq = 0;
let settingsSnapshot: Awaited<ReturnType<typeof snapshotStoreSettings>> = [];

function setActor(user: TestUserRecord): void {
  authState.currentUser = {
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

function nextOrderInput(): PlaceOrderInput {
  seq += 1;
  return {
    checkout: CHECKOUT,
    shippingId: "standard",
    paymentMethod: "VA",
    idempotencyKey: `${TEST_RUN_PREFIX}_race_${seq}`,
  };
}

async function createVariantWithStock(stock: number): Promise<TestVariantRecord> {
  const variant = await createTestVariant({ stock, price: 300_000, status: ProductStatus.ACTIVE });
  variantIds.push(variant.variantId);
  await prisma.inventoryMovement.create({
    data: {
      variantId: variant.variantId,
      type: InventoryMovementType.INITIAL,
      delta: stock,
      reason: "Race test opening stock.",
    },
  });
  return variant;
}

async function assertLedgerInvariant(variantId: string): Promise<void> {
  const [variant, aggregate] = await Promise.all([
    prisma.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: { stock: true } }),
    prisma.inventoryMovement.aggregate({ where: { variantId }, _sum: { delta: true } }),
  ]);
  expect(variant.stock).toBeGreaterThanOrEqual(0);
  expect(variant.stock).toBe(aggregate._sum.delta ?? 0);
}

describe.skipIf(process.env.NODE_ENV === "production")("stock race condition integration", () => {
  beforeAll(async () => {
    settingsSnapshot = await snapshotStoreSettings();
    await setShippingRatesForTest({
      standard: 15_000,
      standardEta: "3-5 business days",
      express: 35_000,
      expressEta: "1-2 business days",
    });
    for (const label of ["race_a", "race_b", "race_c", "race_d"]) {
      users.push(await createTestUser(label));
    }
    const owner = await prisma.user.create({
      data: {
        email: `${TEST_RUN_PREFIX}_race_owner@test.local`,
        name: "Race Owner",
        role: Role.OWNER,
      },
      select: { id: true, email: true, name: true, role: true },
    });
    users.push({
      userId: owner.id,
      email: owner.email,
      name: owner.name ?? "Race Owner",
      role: owner.role,
    });
  });

  beforeEach(async () => {
    const userIds = users.map((u) => u.userId);
    const orders = await prisma.order.findMany({
      where: { userId: { in: userIds } },
      select: { id: true },
    });
    const orderIds = orders.map((o) => o.id);
    if (orderIds.length > 0) {
      await prisma.inventoryMovement.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    }
    await prisma.cart.deleteMany({ where: { userId: { in: userIds } } });
  });

  afterAll(async () => {
    await restoreStoreSettings(settingsSnapshot);
    await cleanupTestData();
    const owner = users.find((u) => u.role === Role.OWNER);
    if (owner) await prisma.user.deleteMany({ where: { id: owner.userId } });
    await prisma.$disconnect();
  });

  it("allows exactly 2 winners when 4 parallel buyers compete for 2 remaining units", async () => {
    const variant = await createVariantWithStock(2);
    const buyers = users.slice(0, 4);
    for (const buyer of buyers) {
      const cart = await cartRepository.getOrCreateCartByUserId(buyer.userId);
      await cartRepository.upsertItem(cart.id, variant.variantId, 1);
    }

    const promises = buyers.map((buyer) => {
      setActor(buyer);
      return orderService.placeOrder(nextOrderInput());
    });
    const results = await Promise.allSettled(promises);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(2);
    expect(
      await prisma.order.count({
        where: {
          userId: { in: buyers.map((b) => b.userId) },
          status: OrderStatus.PENDING_PAYMENT,
        },
      })
    ).toBe(2);
    await assertLedgerInvariant(variant.variantId);
  });

  it("prevents negative stock when checkout races against manual owner stock decrement", async () => {
    const variant = await createVariantWithStock(1);
    const buyer = users[0];
    const owner = users.find((u) => u.role === Role.OWNER);
    if (!buyer || !owner) throw new Error("Missing test actors.");

    const cart = await cartRepository.getOrCreateCartByUserId(buyer.userId);
    await cartRepository.upsertItem(cart.id, variant.variantId, 1);

    setActor(buyer);
    const checkoutPromise = orderService.placeOrder(nextOrderInput());
    setActor(owner);
    const adjustPromise = inventoryService.adjustStock({
      variantId: variant.variantId,
      expectedStock: 1,
      newStock: 0,
      lowStockThreshold: 5,
      reason: "Concurrent physical damage adjustment.",
    });

    const results = await Promise.allSettled([checkoutPromise, adjustPromise]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    await assertLedgerInvariant(variant.variantId);
  });
});
