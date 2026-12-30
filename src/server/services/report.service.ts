import "server-only";

import { OrderStatus, Role } from "@prisma/client";
import { requireRole } from "@/server/auth/guards";
import { AppError } from "@/server/lib/errors";
import {
  getDailySalesPoints,
  getPreviousPeriodChangePercent,
  getReportDateRange,
  type ReportChartDays,
  type ReportPeriod,
} from "@/models/domain/reportRules";
import type {
  LowStockReportDTO,
  RecentOrderReportDTO,
  ReportDashboardDTO,
  ReportSalesSummaryDTO,
  TopProductReportDTO,
} from "@/models/types/report";
import { inventoryRepository } from "@/server/repositories/inventory.repository";
import { reportRepository, getOrderStatusCount } from "@/server/repositories/report.repository";

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  today: "Today",
  "7d": "Last 7 Days",
  "30d": "Last 30 Days",
};

function toSafeAmount(amount: number): number {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new AppError("INTERNAL_ERROR", "Report amount is outside the supported range.");
  }
  return amount;
}

function toSummary(
  period: ReportPeriod,
  totals: Awaited<ReturnType<typeof reportRepository.getPeriodTotals>>
): ReportSalesSummaryDTO {
  const verifiedSales = toSafeAmount(totals.verifiedSales);
  const refundPendingAmount = toSafeAmount(totals.refundPendingAmount);
  const previousPeriodSales = toSafeAmount(totals.previousPeriodSales);
  return {
    period,
    periodLabel: PERIOD_LABELS[period],
    verifiedSales,
    orderCount: totals.orderCount,
    averageOrderValue: totals.orderCount > 0 ? Math.round(verifiedSales / totals.orderCount) : 0,
    refundPendingAmount,
    previousPeriodSales,
    previousPeriodChangePercent: getPreviousPeriodChangePercent(verifiedSales, previousPeriodSales),
    pendingPaymentCount: getOrderStatusCount(totals.orderStatuses, OrderStatus.PENDING_PAYMENT),
    paidCount: getOrderStatusCount(totals.orderStatuses, OrderStatus.PAID),
    processingCount: getOrderStatusCount(totals.orderStatuses, OrderStatus.PROCESSING),
    completedCount: getOrderStatusCount(totals.orderStatuses, OrderStatus.COMPLETED),
  };
}

async function buildSummary(period: ReportPeriod, now: Date): Promise<ReportSalesSummaryDTO> {
  const totals = await reportRepository.getPeriodTotals(getReportDateRange(period, now));
  return toSummary(period, totals);
}

async function buildDailySales(days: ReportChartDays, now: Date) {
  const period: ReportPeriod = days === 7 ? "7d" : "30d";
  const range = getReportDateRange(period, now);
  const rows = await reportRepository.getDailySales(range.start, range.end);
  const salesByDate = new Map(rows.map((row) => [row.date, toSafeAmount(Number(row.amount))]));
  return getDailySalesPoints(days, now, salesByDate);
}

export const reportService = {
  async getSalesSummary(period: ReportPeriod, now = new Date()): Promise<ReportSalesSummaryDTO> {
    await requireRole(Role.OWNER);
    return buildSummary(period, now);
  },

  async getDashboard(
    period: ReportPeriod,
    chartDays: ReportChartDays,
    now = new Date()
  ): Promise<ReportDashboardDTO> {
    await requireRole(Role.OWNER);
    const [summary, dailySales] = await Promise.all([
      buildSummary(period, now),
      buildDailySales(chartDays, now),
    ]);
    return { summary, dailySales };
  },

  async getDailySales(days: ReportChartDays, now = new Date()) {
    await requireRole(Role.OWNER);
    return buildDailySales(days, now);
  },

  async getTopProducts(now = new Date()): Promise<TopProductReportDTO[]> {
    await requireRole(Role.OWNER);
    const grouped = await reportRepository.listTopProducts(getReportDateRange("30d", now));
    return grouped.map((row) => ({
      name: row.nameSnapshot,
      quantity: row._sum.quantity ?? 0,
    }));
  },

  async getLowStock(limit = 15): Promise<LowStockReportDTO[]> {
    await requireRole(Role.OWNER);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new AppError("VALIDATION_ERROR", "Report limit must be between 1 and 100.");
    }
    const rows = await inventoryRepository.listLowVariants({ activeOnly: true, limit });
    return rows.map((row) => ({
      productName: row.productName,
      categoryName: row.categoryName,
      colorName: row.colorName,
      size: row.size,
      stock: row.stock,
      threshold: row.lowStockThreshold,
    }));
  },

  async getRecentOrders(
    options: { limit?: number; statuses?: OrderStatus[] } = {}
  ): Promise<RecentOrderReportDTO[]> {
    await requireRole(Role.OWNER);
    const limit = options.limit ?? 5;
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new AppError("VALIDATION_ERROR", "Report limit must be between 1 and 100.");
    }
    const orders = await reportRepository.listRecentOrders(limit, options.statuses);
    return orders.map((order) => ({
      orderNumber: order.orderNumber,
      status: order.status,
      total: order.total,
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    }));
  },
};
