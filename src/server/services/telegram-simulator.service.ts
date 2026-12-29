import "server-only";

import { OrderStatus, ProductStatus } from "@prisma/client";
import {
  formatHelpMessage,
  formatLowStockMessage,
  formatOrderDetailMessage,
  formatRecentOrdersMessage,
  formatSalesReportMessage,
  formatTopProductsMessage,
  formatWibTimestamp,
  parseTelegramCommand,
} from "@/models/domain/telegramFormatter";
import { prisma } from "@/server/db/prisma";
import { auditRepository } from "@/server/repositories/audit.repository";
import { reportService } from "@/server/services/report.service";
import { storeSettingsService } from "@/server/services/store-settings.service";

async function queryLowStock(timestampWib: string) {
  const threshold = await storeSettingsService.getDefaultLowStockThreshold();
  const variants = await prisma.productVariant.findMany({
    where: { product: { status: ProductStatus.ACTIVE }, stock: { lte: threshold } },
    orderBy: [{ stock: "asc" }, { sku: "asc" }],
    include: {
      product: { select: { name: true, category: { select: { name: true } } } },
      color: { select: { name: true } },
    },
  });

  return formatLowStockMessage(
    variants.map((v) => ({
      productName: v.product.name,
      categoryName: v.product.category.name,
      colorName: v.color.name,
      size: v.size,
      stock: v.stock,
      threshold,
    })),
    timestampWib
  );
}

async function queryOrdersList(
  whereStatus: OrderStatus[] | null,
  title: string,
  timestampWib: string
) {
  const orders = await prisma.order.findMany({
    where: whereStatus ? { status: { in: whereStatus } } : undefined,
    orderBy: { createdAt: "desc" },
    take: 5,
    include: { items: { select: { quantity: true } } },
  });

  return formatRecentOrdersMessage(
    title,
    orders.map((o) => ({
      orderNumber: o.orderNumber,
      status: o.status,
      total: o.total,
      itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    })),
    timestampWib
  );
}

async function getSalesReport(
  period: "today" | "7d" | "30d",
  timestampWib: string,
  now: Date
): Promise<string> {
  const summary = await reportService.getSalesSummary(period, now);
  return formatSalesReportMessage({ ...summary, timestampWib });
}

export const telegramSimulatorService = {
  async executeCommand(
    rawCommand: string,
    command: string,
    arg: string,
    now: Date
  ): Promise<string> {
    const timestampWib = formatWibTimestamp(now);
    let reply = "";

    switch (command) {
      case "/help":
      case "/start":
        reply = formatHelpMessage();
        break;
      case "/sales_today":
        reply = await getSalesReport("today", timestampWib, now);
        break;
      case "/sales_week":
        reply = await getSalesReport("7d", timestampWib, now);
        break;
      case "/sales_month":
        reply = await getSalesReport("30d", timestampWib, now);
        break;
      case "/dashboard":
      case "/summary": {
        const [sales, lowStock, pending] = await Promise.all([
          getSalesReport("today", timestampWib, now),
          queryLowStock(timestampWib),
          queryOrdersList(
            [OrderStatus.PAID, OrderStatus.PENDING_PAYMENT],
            "ORDERS NEEDING ATTENTION",
            timestampWib
          ),
        ]);
        reply = `${sales}\n\n---\n${pending}\n\n---\n${lowStock}`;
        break;
      }
      case "/low_stock":
        reply = await queryLowStock(timestampWib);
        break;
      case "/recent_orders":
      case "/orders":
        reply = await queryOrdersList(null, "5 MOST RECENT ORDERS", timestampWib);
        break;
      case "/pending_orders":
        reply = await queryOrdersList(
          [OrderStatus.PAID, OrderStatus.PENDING_PAYMENT],
          "PENDING & PAID ORDERS",
          timestampWib
        );
        break;
      case "/top_products":
        reply = formatTopProductsMessage(await reportService.getTopProducts(now), timestampWib);
        break;
      case "/order": {
        if (!arg) {
          reply = "Usage: /order <orderNumber> (example: /order ZCT-2611-0002)";
          break;
        }
        const order = await prisma.order.findUnique({
          where: { orderNumber: arg.toUpperCase() },
          include: { items: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
        });
        reply = order
          ? formatOrderDetailMessage(
              {
                orderNumber: order.orderNumber,
                status: order.status,
                paymentStatus: order.payments[0]?.status ?? "UNKNOWN",
                total: order.total,
                shippingCourier: order.shippingCourier,
                trackingNumber: order.trackingNumber,
                items: order.items.map((i) => ({
                  name: i.nameSnapshot,
                  color: i.colorSnapshot,
                  size: i.sizeSnapshot,
                  quantity: i.quantity,
                })),
              },
              timestampWib
            )
          : `Order #${arg.toUpperCase()} was not found in the database.`;
        break;
      }
      default:
        reply = `Unknown command "${rawCommand}". Type /help to see available monitoring commands.`;
    }

    return reply;
  },

  async runCommand(rawCommand: string, actorUserId: string, now = new Date()): Promise<string> {
    const parsed = parseTelegramCommand(rawCommand);
    let succeeded = false;
    try {
      const reply = await this.executeCommand(rawCommand, parsed.command, parsed.arg, now);
      succeeded = true;
      return reply;
    } finally {
      await auditRepository.createSimulatorLog({
        actorUserId,
        action: "TELEGRAM_COMMAND",
        entity: parsed.command || "UNKNOWN",
        metadata: {
          command: parsed.command || "UNKNOWN",
          hasArgument: Boolean(parsed.arg),
          succeeded,
          executedAt: now.toISOString(),
        },
      });
    }
  },
};
