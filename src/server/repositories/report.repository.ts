import "server-only";

import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { ReportDateRange } from "@/models/domain/reportRules";

export const reportRepository = {
  async getPeriodTotals(range: ReportDateRange) {
    const paidWhere = {
      status: PaymentStatus.PAID,
      paidAt: { gte: range.start, lt: range.end },
    };
    const refundWhere = {
      status: PaymentStatus.REFUND_PENDING,
      paidAt: { gte: range.start, lt: range.end },
    };
    const previousWhere = {
      status: PaymentStatus.PAID,
      paidAt: { gte: range.previousStart, lt: range.previousEnd },
    };
    const [paid, refundPending, previous, orderStatuses] = await Promise.all([
      prisma.payment.aggregate({
        where: paidWhere,
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.payment.aggregate({ where: refundWhere, _sum: { amount: true } }),
      prisma.payment.aggregate({ where: previousWhere, _sum: { amount: true } }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);

    return {
      verifiedSales: paid._sum.amount ?? 0,
      orderCount: paid._count._all,
      refundPendingAmount: refundPending._sum.amount ?? 0,
      previousPeriodSales: previous._sum.amount ?? 0,
      orderStatuses,
    };
  },

  async getDailySales(start: Date, end: Date) {
    return prisma.$queryRaw<Array<{ date: string; amount: string }>>(Prisma.sql`
      SELECT
        TO_CHAR(DATE("paidAt" AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM-DD') AS "date",
        SUM("amount")::text AS "amount"
      FROM "payments"
      WHERE "status" = 'PAID'
        AND "paidAt" >= ${start}
        AND "paidAt" < ${end}
      GROUP BY DATE("paidAt" AT TIME ZONE 'Asia/Jakarta')
      ORDER BY "date"
    `);
  },

  async listTopProducts(range: ReportDateRange) {
    return prisma.orderItem.groupBy({
      by: ["nameSnapshot"],
      where: {
        order: {
          payments: {
            some: {
              status: PaymentStatus.PAID,
              paidAt: { gte: range.start, lt: range.end },
            },
          },
        },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    });
  },

  async listRecentOrders(limit: number, statuses?: OrderStatus[]) {
    return prisma.order.findMany({
      where: statuses ? { status: { in: statuses } } : undefined,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      select: {
        orderNumber: true,
        status: true,
        total: true,
        items: { select: { quantity: true } },
      },
    });
  },
};

export function getOrderStatusCount(
  counts: Array<{ status: OrderStatus; _count: { _all: number } }>,
  status: OrderStatus
): number {
  return counts.find((row) => row.status === status)?._count._all ?? 0;
}
