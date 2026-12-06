import "server-only";

import { AuditChannel, OrderStatus, ProductStatus } from "@prisma/client";
import {
  formatHelpMessage,
  formatLowStockMessage,
  formatOrderDetailMessage,
  formatRecentOrdersMessage,
  formatSalesReportMessage,
  formatWibTimestamp,
  parseTelegramCommand,
} from "@/models/domain/telegramFormatter";
import { prisma } from "@/server/db/prisma";

const VERIFIED_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.COMPLETED,
];

async function querySalesPeriod(days: number, periodLabel: string, timestampWib: string) {
  const now = new Date();
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const prevStart = new Date(start.getTime() - days * 24 * 60 * 60 * 1000);

  const [currentAgg, prevAgg, pending, paid, processing, completed] = await Promise.all([
    prisma.order.aggregate({
      where: { status: { in: VERIFIED_ORDER_STATUSES }, createdAt: { gte: start } },
      _sum: { total: true },
      _count: { id: true },
    }),
    prisma.order.aggregate({
      where: {
        status: { in: VERIFIED_ORDER_STATUSES },
        createdAt: { gte: prevStart, lt: start },
      },
      _sum: { total: true },
    }),
    prisma.order.count({ where: { status: OrderStatus.PENDING_PAYMENT } }),
    prisma.order.count({ where: { status: OrderStatus.PAID } }),
    prisma.order.count({ where: { status: OrderStatus.PROCESSING } }),
    prisma.order.count({ where: { status: OrderStatus.COMPLETED } }),
  ]);

  const verifiedSales = currentAgg._sum.total ?? 0;
  const orderCount = currentAgg._count.id ?? 0;

  return formatSalesReportMessage({
    periodLabel,
    verifiedSales,
    orderCount,
    averageOrderValue: orderCount > 0 ? Math.round(verifiedSales / orderCount) : 0,
    pendingPaymentCount: pending,
    paidCount: paid,
    processingCount: processing,
    completedCount: completed,
    previousPeriodSales: prevAgg._sum.total ?? 0,
    timestampWib,
  });
}

async function queryLowStock(timestampWib: string) {
  const variants = await prisma.productVariant.findMany({
    where: { product: { status: ProductStatus.ACTIVE }, stock: { lte: 5 } },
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
      threshold: v.lowStockThreshold,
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

async function queryTopProducts(timestampWib: string): Promise<string> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const grouped = await prisma.orderItem.groupBy({
    by: ["nameSnapshot"],
    where: { order: { status: { in: VERIFIED_ORDER_STATUSES }, createdAt: { gte: since } } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 5,
  });

  if (grouped.length === 0) {
    return `TOP PRODUCTS (30 DAYS)\nNo verified sales recorded in the last 30 days.\nUpdated: ${timestampWib}`;
  }

  const lines = ["TOP PRODUCTS (LAST 30 DAYS)"];
  grouped.forEach((row, idx) => {
    lines.push(`${idx + 1}. ${row.nameSnapshot} — ${row._sum.quantity ?? 0} units sold`);
  });
  lines.push(`Updated: ${timestampWib}`);
  return lines.join("\n");
}

export const telegramSimulatorService = {
  async runCommand(rawCommand: string, actorUserId: string): Promise<string> {
    const { command, arg } = parseTelegramCommand(rawCommand);
    const timestampWib = formatWibTimestamp();
    let reply = "";

    switch (command) {
      case "/help":
      case "/start":
        reply = formatHelpMessage();
        break;
      case "/sales_today":
        reply = await querySalesPeriod(1, "Today (24h)", timestampWib);
        break;
      case "/sales_week":
        reply = await querySalesPeriod(7, "Last 7 Days", timestampWib);
        break;
      case "/sales_month":
        reply = await querySalesPeriod(30, "Last 30 Days", timestampWib);
        break;
      case "/dashboard":
      case "/summary": {
        const [sales, lowStock, pending] = await Promise.all([
          querySalesPeriod(1, "Daily Digest", timestampWib),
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
        reply = await queryTopProducts(timestampWib);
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
        metadata: { rawCommand, executedAt: new Date().toISOString() },
      },
    });

    return reply;
  },
};
