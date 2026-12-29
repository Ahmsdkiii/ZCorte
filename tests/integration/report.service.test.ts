import { PaymentMethod, PaymentStatus, Role, OrderStatus } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide both database URLs directly.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for report integration tests.");
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { user: null as { id: string; email: string; name: string | null; role: string } | null };
});

vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: authState.user })),
}));

import { prisma } from "@/server/db/prisma";
import { reportService } from "@/server/services/report.service";
import { telegramSimulatorService } from "@/server/services/telegram-simulator.service";

const reportNow = new Date("2041-03-01T04:00:00.000Z");
const createdUserIds: string[] = [];
const createdOrderIds: string[] = [];
let ownerId = "";
let ownerEmail = "";
let sequence = 0;

async function createUser(role: Role): Promise<string> {
  sequence += 1;
  const user = await prisma.user.create({
    data: {
      email: `report_${sequence}_${Date.now()}@test.local`,
      name: `Report Test ${sequence}`,
      role,
    },
    select: { id: true, email: true },
  });
  createdUserIds.push(user.id);
  if (role === Role.OWNER) {
    ownerId = user.id;
    ownerEmail = user.email;
  }
  return user.id;
}

function useUser(id: string, role: Role, email = ownerEmail): void {
  authState.user = { id, email, name: "Report Test", role };
}

async function createPaymentFixture(
  userId: string,
  amount: number,
  status: PaymentStatus,
  orderStatus: OrderStatus,
  paidAt: Date | null
): Promise<void> {
  sequence += 1;
  const order = await prisma.order.create({
    data: {
      orderNumber: `REPORT-${sequence}-${Date.now()}`,
      userId,
      status: orderStatus,
      subtotal: amount,
      shippingCost: 0,
      total: amount,
      shippingMethod: "standard",
      shippingAddress: {},
      idempotencyKey: `report_${sequence}`,
      expiresAt: new Date(reportNow.getTime() + 86_400_000),
    },
    select: { id: true },
  });
  createdOrderIds.push(order.id);
  await prisma.payment.create({
    data: {
      orderId: order.id,
      method: PaymentMethod.VA,
      provider: "report-test",
      status,
      amount,
      paidAt,
    },
  });
}

describe.skipIf(process.env.NODE_ENV === "production")("report service integration", () => {
  beforeAll(async () => {
    ownerId = await createUser(Role.OWNER);
    await createUser(Role.CUSTOMER);
    useUser(ownerId, Role.OWNER);
    const todayPayment = new Date("2041-03-01T03:00:00.000Z");
    const yesterdayPayment = new Date("2041-02-28T04:00:00.000Z");
    await createPaymentFixture(
      ownerId,
      1_000,
      PaymentStatus.PAID,
      OrderStatus.PROCESSING,
      todayPayment
    );
    await createPaymentFixture(
      ownerId,
      2_500,
      PaymentStatus.PAID,
      OrderStatus.SHIPPED,
      todayPayment
    );
    await createPaymentFixture(
      ownerId,
      7_000,
      PaymentStatus.REFUNDED,
      OrderStatus.COMPLETED,
      todayPayment
    );
    await createPaymentFixture(
      ownerId,
      400,
      PaymentStatus.REFUND_PENDING,
      OrderStatus.CANCELLED,
      todayPayment
    );
    await createPaymentFixture(
      ownerId,
      600,
      PaymentStatus.PAID,
      OrderStatus.COMPLETED,
      yesterdayPayment
    );
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it("counts PAID payments by paidAt, excluding refunds and retaining paid order statuses", async () => {
    useUser(ownerId, Role.OWNER);
    const report = await reportService.getSalesSummary("today", reportNow);

    expect(report).toMatchObject({
      verifiedSales: 3_500,
      orderCount: 2,
      averageOrderValue: 1_750,
      refundPendingAmount: 400,
      previousPeriodSales: 600,
      previousPeriodChangePercent: 483,
    });
    expect(report.processingCount).toBeGreaterThanOrEqual(1);
    expect(report.completedCount).toBeGreaterThanOrEqual(1);
  });

  it("uses the same report totals for dashboard and Telegram commands", async () => {
    useUser(ownerId, Role.OWNER);
    const dashboard = await reportService.getDashboard("today", 7, reportNow);
    const salesReply = await telegramSimulatorService.runCommand(
      "/sales_today",
      ownerId,
      reportNow
    );
    const dashboardReply = await telegramSimulatorService.runCommand(
      "/dashboard",
      ownerId,
      reportNow
    );

    expect(dashboard.dailySales).toHaveLength(7);
    expect(dashboard.summary.verifiedSales).toBe(3_500);
    expect(salesReply).toContain("Verified Sales: Rp3.500");
    expect(salesReply).toContain("Refund Pending: Rp400");
    expect(dashboardReply).toContain("Verified Sales: Rp3.500");
    expect(dashboardReply).toContain("Average Order Value: Rp1.750");
    const logs = await prisma.auditLog.findMany({
      where: { actorUserId: ownerId, action: "TELEGRAM_COMMAND" },
      orderBy: { createdAt: "desc" },
      take: 2,
    });
    expect(logs).toHaveLength(2);
    expect(logs.map((log) => log.entity)).toEqual(["/dashboard", "/sales_today"]);
    expect(logs[0]?.metadata).not.toHaveProperty("rawCommand");
  });

  it("rejects non-OWNER access", async () => {
    const customerId = createdUserIds.find((id) => id !== ownerId);
    if (!customerId) throw new Error("Report test customer was not created.");
    useUser(customerId, Role.CUSTOMER, `customer_${customerId}@test.local`);

    await expect(reportService.getSalesSummary("today", reportNow)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
