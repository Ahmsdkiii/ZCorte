import { describe, expect, it } from "vitest";
import {
  formatLowStockMessage,
  formatOrderDetailMessage,
  formatSalesReportMessage,
  parseTelegramCommand,
} from "@/models/domain/telegramFormatter";

describe("telegramFormatter (FR-041)", () => {
  it("normalizes commands with or without leading slash and extracts arguments", () => {
    expect(parseTelegramCommand("  /Order ZCT-2611-0001 ")).toEqual({
      command: "/order",
      arg: "ZCT-2611-0001",
    });
    expect(parseTelegramCommand("sales_today")).toEqual({
      command: "/sales_today",
      arg: "",
    });
  });

  it("formats sales report with previous period delta", () => {
    const text = formatSalesReportMessage({
      periodLabel: "Today",
      verifiedSales: 1_500_000,
      orderCount: 2,
      averageOrderValue: 750_000,
      refundPendingAmount: 0,
      pendingPaymentCount: 1,
      paidCount: 1,
      processingCount: 0,
      completedCount: 1,
      previousPeriodChangePercent: 50,
      timestampWib: "06 Des 2026, 15:30 WIB",
    });

    expect(text).toContain("Verified Sales: Rp1.500.000");
    expect(text).toContain("vs Previous Period: +50%");
    expect(text).toContain("06 Des 2026, 15:30 WIB");
  });

  it("flags out-of-stock and low-stock variants cleanly", () => {
    const text = formatLowStockMessage(
      [
        {
          productName: "Utility Overshirt",
          categoryName: "Outerwear",
          colorName: "Graphite",
          size: "M",
          stock: 0,
          threshold: 5,
        },
      ],
      "06 Des 2026, 15:30 WIB"
    );

    expect(text).toContain("Utility Overshirt (Graphite / M) [OUT OF STOCK]");
  });

  it("omits PII and includes privacy note on order detail output", () => {
    const text = formatOrderDetailMessage(
      {
        orderNumber: "ZCT-2611-0002",
        status: "SHIPPED",
        paymentStatus: "PAID",
        total: 1_245_000,
        shippingCourier: "JNE Express",
        trackingNumber: "JNE88291044512",
        items: [{ name: "Trail Shell", color: "Olive", size: "L", quantity: 1 }],
      },
      "06 Des 2026, 15:30 WIB"
    );

    expect(text).toContain("ORDER #ZCT-2611-0002");
    expect(text).toContain("JNE Express (JNE88291044512)");
    expect(text).toContain("omitted for privacy");
  });
});
