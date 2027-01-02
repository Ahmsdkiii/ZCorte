import { OrderStatus, PaymentMethod, PaymentStatus, Prisma, Role } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // Environment may be supplied directly by the runner.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for report accuracy tests.");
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

// 2042-05-10 12:00:00 WIB = 2042-05-10T05:00:00.000Z
const REPORT_NOW = new Date("2042-05-10T05:00:00.000Z");
const createdUserIds: string[] = [];
const createdOrderIds: string[] = [];
let ownerId = "";
let seq = 0;

async function createPaidOrder(
  userId: string,
  amount: number,
  paymentStatus: PaymentStatus,
  orderStatus: OrderStatus,
  paidAt: Date
): Promise<void> {
  seq += 1;
  const order = await prisma.order.create({
    data: {
      orderNumber: `ACC-${seq}-${Date.now()}`,
      userId,
      status: orderStatus,
      subtotal: amount,
      shippingCost: 0,
      total: amount,
      shippingMethod: "standard",
      shippingAddress: {},
      idempotencyKey: `acc_${seq}_${Date.now()}`,
      expiresAt: new Date(REPORT_NOW.getTime() + 86_400_000),
    },
    select: { id: true },
  });
  createdOrderIds.push(order.id);
  await prisma.payment.create({
    data: {
      orderId: order.id,
      method: PaymentMethod.VA,
      provider: "accuracy-test",
      status: paymentStatus,
      amount,
      paidAt,
    },
  });
}

describe.skipIf(process.env.NODE_ENV === "production")(
  "report accuracy across WIB boundaries, dashboard, Telegram, and SQL",
  () => {
    beforeAll(async () => {
      const owner = await prisma.user.create({
        data: {
          email: `report_acc_${Date.now()}@test.local`,
          name: "Report Accuracy Owner",
          role: Role.OWNER,
        },
        select: { id: true, email: true },
      });
      ownerId = owner.id;
      createdUserIds.push(owner.id);
      authState.user = { id: owner.id, email: owner.email, name: "Owner", role: Role.OWNER };

      // 2042-05-09 23:59:30 WIB (belongs to previous day in Asia/Jakarta)
      await createPaidOrder(
        ownerId,
        150_000,
        PaymentStatus.PAID,
        OrderStatus.COMPLETED,
        new Date("2042-05-09T16:59:30.000Z")
      );
      // 2042-05-10 00:00:30 WIB (belongs to today in Asia/Jakarta)
      await createPaidOrder(
        ownerId,
        250_000,
        PaymentStatus.PAID,
        OrderStatus.PROCESSING,
        new Date("2042-05-09T17:00:30.000Z")
      );
      // 2042-05-10 09:00:00 WIB (same day in Asia/Jakarta)
      await createPaidOrder(
        ownerId,
        350_000,
        PaymentStatus.PAID,
        OrderStatus.PAID,
        new Date("2042-05-10T02:00:00.000Z")
      );
      // 2042-05-10 10:00:00 WIB REFUND_PENDING (excluded from verifiedSales)
      await createPaidOrder(
        ownerId,
        125_000,
        PaymentStatus.REFUND_PENDING,
        OrderStatus.CANCELLED,
        new Date("2042-05-10T03:00:00.000Z")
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

    it("matches raw SQL totals across Asia/Jakarta midnight boundary and matches Telegram output", async () => {
      const [dashboard, salesTodayMsg, salesWeekMsg, summaryMsg, sqlRows] = await Promise.all([
        reportService.getDashboard("today", 7, REPORT_NOW),
        telegramSimulatorService.runCommand("/sales_today", ownerId, REPORT_NOW),
        telegramSimulatorService.runCommand("/sales_week", ownerId, REPORT_NOW),
        telegramSimulatorService.runCommand("/summary", ownerId, REPORT_NOW),
        prisma.$queryRaw<Array<{ today_sales: string; prev_sales: string; today_orders: string }>>(
          Prisma.sql`
            SELECT
              COALESCE(SUM(CASE WHEN DATE("paidAt" AT TIME ZONE 'Asia/Jakarta') = DATE '2042-05-10' THEN "amount" ELSE 0 END), 0)::text AS "today_sales",
              COALESCE(SUM(CASE WHEN DATE("paidAt" AT TIME ZONE 'Asia/Jakarta') = DATE '2042-05-09' THEN "amount" ELSE 0 END), 0)::text AS "prev_sales",
              COUNT(CASE WHEN DATE("paidAt" AT TIME ZONE 'Asia/Jakarta') = DATE '2042-05-10' THEN 1 END)::text AS "today_orders"
            FROM "payments"
            WHERE "status" = 'PAID'
              AND "paidAt" >= '2042-05-08T17:00:00.000Z'
              AND "paidAt" < '2042-05-10T17:00:00.000Z'
          `
        ),
      ]);

      const sql = sqlRows[0];
      expect(Number(sql?.today_sales)).toBe(600_000);
      expect(Number(sql?.prev_sales)).toBe(150_000);
      expect(Number(sql?.today_orders)).toBe(2);

      expect(dashboard.summary.verifiedSales).toBe(Number(sql?.today_sales));
      expect(dashboard.summary.previousPeriodSales).toBe(Number(sql?.prev_sales));
      expect(dashboard.summary.orderCount).toBe(Number(sql?.today_orders));
      expect(dashboard.summary.refundPendingAmount).toBe(125_000);

      expect(salesTodayMsg).toContain("Verified Sales: Rp600.000");
      expect(salesTodayMsg).toContain("Paid Orders: 2");
      expect(summaryMsg).toContain("Verified Sales: Rp600.000");
      expect(salesWeekMsg).toContain("Verified Sales: Rp750.000");
    });
  }
);
