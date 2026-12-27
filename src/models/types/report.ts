import type { DailySalesPoint, ReportPeriod } from "@/models/domain/reportRules";

export interface ReportSalesSummaryDTO {
  period: ReportPeriod;
  periodLabel: string;
  verifiedSales: number;
  orderCount: number;
  averageOrderValue: number;
  refundPendingAmount: number;
  previousPeriodSales: number;
  previousPeriodChangePercent: number;
  pendingPaymentCount: number;
  paidCount: number;
  processingCount: number;
  completedCount: number;
}

export interface ReportDashboardDTO {
  summary: ReportSalesSummaryDTO;
  dailySales: DailySalesPoint[];
}

export interface TopProductReportDTO {
  name: string;
  quantity: number;
}
