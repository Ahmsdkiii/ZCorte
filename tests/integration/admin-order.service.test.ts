import { OrderStatus, PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { adminOrderService } from "@/server/services/admin-order.service";

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide database URLs directly.
    }
  }
  if (process.env.DATABASE_URL_TEST) process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { currentUser: null as AuthContext | null };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guards", () => ({
  requireRole: vi.fn(async (role: Role) => {
    if (!authState.currentUser) throw new AppError("UNAUTHENTICATED", "Authentication required.");
    if (authState.currentUser.role !== role) {
      throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
    }
    return authState.currentUser;
  }),
}));

const runPrefix = `__test_admin_order_${Date.now()}`;
let sequence = 0;
let ownerId = "";
let customerId = "";
const orderIds: string[] = [];

function nextOrderNumber(): string {
  sequence += 1;
  return `${runPrefix}-${sequence}`;
}

async function createOrder(options: {
  status: OrderStatus;
  expiresAt?: Date;
}): Promise<{ id: string; orderNumber: string }> {
  const orderNumber = nextOrderNumber();
  const order = await prisma.order.create({
    data: {
      orderNumber,
      userId: customerId,
      status: options.status,
      subtotal: 100_000,
      shippingCost: 0,
      total: 100_000,
      shippingMethod: "standard",
      shippingAddress: {},
      idempotencyKey: `${orderNumber}-key`,
      expiresAt: options.expiresAt ?? new Date(Date.now() + 3_600_000),
      payments: { create: { method: PaymentMethod.VA, provider: "test", amount: 100_000 } },
    },
    select: { id: true, orderNumber: true },
  });
  orderIds.push(order.id);
  return order;
}

async function expectError(action: Promise<unknown>, code: string): Promise<void> {
  await expect(action).rejects.toMatchObject({ code });
}

describe.skipIf(process.env.NODE_ENV === "production")("admin order service integration", () => {
  beforeAll(async () => {
    const [owner, customer] = await Promise.all([
      prisma.user.create({
        data: { email: `${runPrefix}-owner@test.local`, name: "Test Owner", role: Role.OWNER },
        select: { id: true, email: true, name: true, role: true },
      }),
      prisma.user.create({
        data: {
          email: `${runPrefix}-customer@test.local`,
          name: "Test Customer",
          role: Role.CUSTOMER,
        },
        select: { id: true },
      }),
    ]);
    ownerId = owner.id;
    customerId = customer.id;
    authState.currentUser = {
      userId: owner.id,
      email: owner.email,
      name: owner.name ?? "Test Owner",
      role: owner.role,
    };
  });

  beforeEach(async () => {
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    orderIds.length = 0;
    authState.currentUser = {
      userId: ownerId,
      email: `${runPrefix}-owner@test.local`,
      name: "Test Owner",
      role: Role.OWNER,
    };
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, customerId] } } });
    await prisma.$disconnect();
  });

  it("filters Owner orders by status, date, and order number", async () => {
    const paid = await createOrder({ status: OrderStatus.PAID });
    await createOrder({ status: OrderStatus.PROCESSING });

    const result = await adminOrderService.list({
      status: OrderStatus.PAID,
      query: paid.orderNumber,
      from: "2026-01-01",
      to: "2030-01-01",
    });

    expect(result).toMatchObject({ total: 1, page: 1, limit: 20 });
    expect(result.orders).toMatchObject([{ id: paid.id, orderNumber: paid.orderNumber }]);
  });

  it("records valid status transitions and shipping data", async () => {
    const order = await createOrder({ status: OrderStatus.PAID });
    const processing = await adminOrderService.updateStatus({
      orderId: order.id,
      toStatus: OrderStatus.PROCESSING,
    });
    const shipped = await adminOrderService.updateStatus({
      orderId: order.id,
      toStatus: OrderStatus.SHIPPED,
      courier: "JNE",
      trackingNo: "AWB-001",
    });
    const completed = await adminOrderService.updateStatus({
      orderId: order.id,
      toStatus: OrderStatus.COMPLETED,
    });
    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: "asc" },
    });

    expect(processing.status).toBe(OrderStatus.PROCESSING);
    expect(shipped).toMatchObject({
      status: OrderStatus.SHIPPED,
      shippingCourier: "JNE",
      trackingNumber: "AWB-001",
    });
    expect(completed.status).toBe(OrderStatus.COMPLETED);
    const auditCount = await prisma.auditLog.count({
      where: { actorUserId: ownerId, action: "ORDER_STATUS_UPDATED", entity: order.orderNumber },
    });
    expect(auditCount).toBe(3);
    expect(history).toMatchObject([
      {
        fromStatus: OrderStatus.PAID,
        toStatus: OrderStatus.PROCESSING,
        actorUserId: ownerId,
        actorType: "OWNER",
      },
      {
        fromStatus: OrderStatus.PROCESSING,
        toStatus: OrderStatus.SHIPPED,
        actorUserId: ownerId,
        actorType: "OWNER",
      },
      {
        fromStatus: OrderStatus.SHIPPED,
        toStatus: OrderStatus.COMPLETED,
        actorUserId: ownerId,
        actorType: "OWNER",
      },
    ]);
  });

  it("rejects manual payment, invalid transitions, and shipment without dispatch data", async () => {
    const paid = await createOrder({ status: OrderStatus.PAID });
    await expectError(
      adminOrderService.updateStatus({ orderId: paid.id, toStatus: OrderStatus.PAID }),
      "INVALID_STATE_TRANSITION"
    );
    await expectError(
      adminOrderService.updateStatus({ orderId: paid.id, toStatus: OrderStatus.SHIPPED }),
      "INVALID_STATE_TRANSITION"
    );
    const processing = await createOrder({ status: OrderStatus.PROCESSING });
    await expectError(
      adminOrderService.updateStatus({ orderId: processing.id, toStatus: OrderStatus.SHIPPED }),
      "VALIDATION_ERROR"
    );
  });

  it("rejects customer and unauthenticated access", async () => {
    authState.currentUser = {
      userId: customerId,
      email: `${runPrefix}-customer@test.local`,
      name: "Test Customer",
      role: Role.CUSTOMER,
    };
    await expectError(adminOrderService.list({}), "FORBIDDEN");

    authState.currentUser = null;
    await expectError(adminOrderService.expireOverdue(), "UNAUTHENTICATED");
  });

  it("expires every overdue pending order idempotently", async () => {
    const overdueOrders = await Promise.all(
      Array.from({ length: 101 }, () =>
        createOrder({
          status: OrderStatus.PENDING_PAYMENT,
          expiresAt: new Date(Date.now() - 1_000),
        })
      )
    );
    const future = await createOrder({ status: OrderStatus.PENDING_PAYMENT });

    expect(await adminOrderService.expireOverdue()).toEqual({ expiredCount: 101 });
    expect(await adminOrderService.expireOverdue()).toEqual({ expiredCount: 0 });
    const [expiredCount, pending] = await Promise.all([
      prisma.order.count({
        where: { id: { in: overdueOrders.map((order) => order.id) }, status: OrderStatus.EXPIRED },
      }),
      prisma.order.findUniqueOrThrow({ where: { id: future.id }, select: { status: true } }),
    ]);
    expect(expiredCount).toBe(101);
    expect(pending.status).toBe(OrderStatus.PENDING_PAYMENT);
  });
});
