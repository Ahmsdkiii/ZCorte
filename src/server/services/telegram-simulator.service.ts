import "server-only";

import { AuditChannel, OrderStatus, Role } from "@prisma/client";
import { requireRole } from "@/server/auth/guards";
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
import { reportService } from "@/server/services/report.service";

async function queryLowStock(timestampWib: string) {
  const variants = await reportService.getLowStock(15);
  return formatLowStockMessage(variants, timestampWib);
}

async function queryOrdersList(
  whereStatus: OrderStatus[] | undefined,
  title: string,
  timestampWib: string
) {
  const orders = await reportService.getRecentOrders({ limit: 5, statuses: whereStatus });
  return formatRecentOrdersMessage(title, orders, timestampWib);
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
  async runCommand(rawCommand: string, actorUserId: string, now = new Date()): Promise<string> {
    await requireRole(Role.OWNER);
    const { command, arg } = parseTelegramCommand(rawCommand);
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
        reply = await queryOrdersList(undefined, "5 MOST RECENT ORDERS", timestampWib);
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

    await prisma.auditLog.create({
      data: {
        actorUserId,
        channel: AuditChannel.SIMULATOR,
        action: "TELEGRAM_COMMAND",
        entity: command || "UNKNOWN",
        metadata: { rawCommand, executedAt: now.toISOString() },
      },
    });

    return reply;
  },
};
