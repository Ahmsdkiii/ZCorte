import "server-only";

import { OrderStatus, Role } from "@prisma/client";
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
import { telegramRepository } from "@/server/repositories/telegram.repository";
import { reportService } from "@/server/services/report.service";

interface CommandContext {
  arg: string;
  timestampWib: string;
  now: Date;
}

type CommandHandler = (ctx: CommandContext) => Promise<string> | string;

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

async function handleSummaryCommand({ timestampWib, now }: CommandContext): Promise<string> {
  const [sales, lowStock, pending] = await Promise.all([
    getSalesReport("today", timestampWib, now),
    queryLowStock(timestampWib),
    queryOrdersList(
      [OrderStatus.PAID, OrderStatus.PENDING_PAYMENT],
      "ORDERS NEEDING ATTENTION",
      timestampWib
    ),
  ]);
  return `${sales}\n\n---\n${pending}\n\n---\n${lowStock}`;
}

async function handleOrderLookupCommand({ arg, timestampWib }: CommandContext): Promise<string> {
  if (!arg) {
    return "Usage: /order <orderNumber> (example: /order ZCT-2611-0002)";
  }
  const orderNumber = arg.toUpperCase();
  const order = await telegramRepository.findOrderForCommand(orderNumber);
  if (!order) {
    return `Order #${orderNumber} was not found in the database.`;
  }

  return formatOrderDetailMessage(
    {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.payments[0]?.status ?? "UNKNOWN",
      total: order.total,
      shippingCourier: order.shippingCourier,
      trackingNumber: order.trackingNumber,
      items: order.items.map((item) => ({
        name: item.nameSnapshot,
        color: item.colorSnapshot,
        size: item.sizeSnapshot,
        quantity: item.quantity,
      })),
    },
    timestampWib
  );
}

const COMMAND_HANDLERS: Record<string, CommandHandler> = {
  "/help": () => formatHelpMessage(),
  "/start": () => formatHelpMessage(),
  "/sales_today": ({ timestampWib, now }) => getSalesReport("today", timestampWib, now),
  "/sales_week": ({ timestampWib, now }) => getSalesReport("7d", timestampWib, now),
  "/sales_month": ({ timestampWib, now }) => getSalesReport("30d", timestampWib, now),
  "/dashboard": handleSummaryCommand,
  "/summary": handleSummaryCommand,
  "/low_stock": ({ timestampWib }) => queryLowStock(timestampWib),
  "/recent_orders": ({ timestampWib }) =>
    queryOrdersList(undefined, "5 MOST RECENT ORDERS", timestampWib),
  "/orders": ({ timestampWib }) => queryOrdersList(undefined, "5 MOST RECENT ORDERS", timestampWib),
  "/pending_orders": ({ timestampWib }) =>
    queryOrdersList(
      [OrderStatus.PAID, OrderStatus.PENDING_PAYMENT],
      "PENDING & PAID ORDERS",
      timestampWib
    ),
  "/top_products": async ({ timestampWib, now }) =>
    formatTopProductsMessage(await reportService.getTopProducts(now), timestampWib),
  "/order": handleOrderLookupCommand,
};

export const telegramSimulatorService = {
  async runCommand(rawCommand: string, actorUserId: string, now = new Date()): Promise<string> {
    await requireRole(Role.OWNER);
    const { command, arg } = parseTelegramCommand(rawCommand);
    const timestampWib = formatWibTimestamp(now);
    const handler = COMMAND_HANDLERS[command];

    const reply = handler
      ? await handler({ arg, timestampWib, now })
      : `Unknown command "${rawCommand}". Type /help to see available monitoring commands.`;

    await telegramRepository.createSimulatorCommandAudit({
      actorUserId,
      entity: command || "UNKNOWN",
      rawCommand,
      executedAt: now,
    });

    return reply;
  },
};
