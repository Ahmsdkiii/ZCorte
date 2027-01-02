import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auditCreate: vi.fn(),
  getLowStock: vi.fn(),
  getRecentOrders: vi.fn(),
  getSalesSummary: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guards", () => ({
  requireRole: vi.fn(async () => ({
    userId: "owner-1",
    email: "owner@zcorte.local",
    name: "Owner",
    role: "OWNER",
  })),
}));
vi.mock("@/server/services/report.service", () => ({
  reportService: {
    getLowStock: mocks.getLowStock,
    getRecentOrders: mocks.getRecentOrders,
    getSalesSummary: mocks.getSalesSummary,
  },
}));
vi.mock("@/server/db/prisma", () => ({
  prisma: {
    auditLog: { create: mocks.auditCreate },
    order: { findUnique: vi.fn() },
  },
}));

import { telegramSimulatorService } from "@/server/services/telegram-simulator.service";

const salesSummary = {
  period: "today" as const,
  periodLabel: "Today",
  verifiedSales: 125_000,
  orderCount: 2,
  averageOrderValue: 62_500,
  refundPendingAmount: 0,
  previousPeriodSales: 100_000,
  previousPeriodChangePercent: 25,
  pendingPaymentCount: 1,
  paidCount: 1,
  processingCount: 0,
  completedCount: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auditCreate.mockResolvedValue({ id: "audit-1" });
  mocks.getSalesSummary.mockResolvedValue(salesSummary);
  mocks.getLowStock.mockResolvedValue([]);
  mocks.getRecentOrders.mockResolvedValue([]);
});

describe("telegramSimulatorService report commands", () => {
  it("delegates /sales_today to ReportService", async () => {
    const reply = await telegramSimulatorService.runCommand(
      "/sales_today",
      "owner-1",
      new Date("2041-03-01T04:00:00.000Z")
    );

    expect(mocks.getSalesSummary).toHaveBeenCalledWith(
      "today",
      new Date("2041-03-01T04:00:00.000Z")
    );
    expect(reply).toContain("Verified Sales: Rp125.000");
  });

  it("uses ReportService for every section of /summary", async () => {
    mocks.getLowStock.mockResolvedValue([
      {
        productName: "Linen Shirt",
        categoryName: "Tops",
        colorName: "Black",
        size: "M",
        stock: 1,
        threshold: 5,
      },
    ]);
    mocks.getRecentOrders.mockResolvedValue([
      { orderNumber: "ZCT-2041-0001", status: "PAID", total: 125_000, itemCount: 1 },
    ]);

    const reply = await telegramSimulatorService.runCommand("/summary", "owner-1");

    expect(mocks.getSalesSummary).toHaveBeenCalledWith("today", expect.any(Date));
    expect(mocks.getLowStock).toHaveBeenCalledWith(15);
    expect(mocks.getRecentOrders).toHaveBeenCalledWith({
      limit: 5,
      statuses: ["PAID", "PENDING_PAYMENT"],
    });
    expect(reply).toContain("Linen Shirt");
    expect(reply).toContain("ZCT-2041-0001");
  });

  it("routes low-stock and recent-order commands through ReportService", async () => {
    await telegramSimulatorService.runCommand("/low_stock", "owner-1");
    await telegramSimulatorService.runCommand("/recent_orders", "owner-1");

    expect(mocks.getLowStock).toHaveBeenCalledWith(15);
    expect(mocks.getRecentOrders).toHaveBeenCalledWith({ limit: 5, statuses: undefined });
  });
});
