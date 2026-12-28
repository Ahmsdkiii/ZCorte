export interface SalesReportInput {
  periodLabel: string;
  verifiedSales: number;
  orderCount: number;
  averageOrderValue: number;
  refundPendingAmount: number;
  pendingPaymentCount: number;
  paidCount: number;
  processingCount: number;
  completedCount: number;
  previousPeriodChangePercent: number;
  timestampWib: string;
}

export interface TopProductReportInput {
  name: string;
  quantity: number;
}

export interface LowStockItemInput {
  productName: string;
  categoryName: string;
  colorName: string;
  size: string | null;
  stock: number;
  threshold: number;
}

export interface RecentOrderInput {
  orderNumber: string;
  status: string;
  total: number;
  itemCount: number;
}

export interface OrderDetailInput {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number;
  shippingCourier: string | null;
  trackingNumber: string | null;
  items: Array<{ name: string; color: string; size: string | null; quantity: number }>;
}

function formatRupiah(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

export function formatWibTimestamp(date: Date = new Date()): string {
  return `${date.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

export function parseTelegramCommand(raw: string): { command: string; arg: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { command: "", arg: "" };
  const [first, ...rest] = trimmed.split(/\s+/);
  const normalized = (first ?? "").toLowerCase();
  const command = normalized.startsWith("/") ? normalized : `/${normalized}`;
  return { command, arg: rest.join(" ").trim() };
}

export function formatHelpMessage(): string {
  return [
    "ZCORTÉ OWNER BOT — MONITORING COMMANDS (READ-ONLY)",
    "",
    "/summary          — Daily executive digest",
    "/dashboard        — Store KPI & operational snapshot",
    "/sales_today      — Verified sales today (WIB)",
    "/sales_week       — Verified sales last 7 days",
    "/sales_month      — Verified sales last 30 days",
    "/recent_orders    — 5 most recent orders (alias: /orders)",
    "/pending_orders   — Orders awaiting payment or processing",
    "/order <number>   — Order items & status (PII-minimized)",
    "/low_stock        — Variants at or below stock threshold",
    "/top_products     — Top 5 best-selling products (30d)",
    "/help             — Show this command reference",
  ].join("\n");
}

export function formatSalesReportMessage(input: SalesReportInput): string {
  const delta =
    input.previousPeriodChangePercent >= 0
      ? `+${input.previousPeriodChangePercent}%`
      : `${input.previousPeriodChangePercent}%`;
  return [
    `ZCORTÉ SALES REPORT — ${input.periodLabel.toUpperCase()}`,
    `Verified Sales: ${formatRupiah(input.verifiedSales)}`,
    `Paid Payments: ${input.orderCount}`,
    `Average Order Value: ${formatRupiah(input.averageOrderValue)}`,
    `Refund Pending: ${formatRupiah(input.refundPendingAmount)}`,
    `Pipeline: Pending ${input.pendingPaymentCount} · Paid ${input.paidCount} · Processing ${input.processingCount} · Completed ${input.completedCount}`,
    `vs Previous Period: ${delta}`,
    `Updated: ${input.timestampWib}`,
  ].join("\n");
}

export function formatTopProductsMessage(
  products: TopProductReportInput[],
  timestampWib: string
): string {
  if (products.length === 0) {
    return `TOP PRODUCTS (30 DAYS)\nNo verified sales recorded in the last 30 days.\nUpdated: ${timestampWib}`;
  }
  const lines = ["TOP PRODUCTS (LAST 30 DAYS)"];
  products.forEach((product, index) => {
    lines.push(`${index + 1}. ${product.name} — ${product.quantity} units sold`);
  });
  lines.push(`Updated: ${timestampWib}`);
  return lines.join("\n");
}

export function formatLowStockMessage(items: LowStockItemInput[], timestampWib: string): string {
  if (items.length === 0) {
    return `LOW STOCK REPORT\nAll active product variants are currently above their stock thresholds.\nUpdated: ${timestampWib}`;
  }

  const lines = [`LOW STOCK & OUT-OF-STOCK ALERT (${items.length} variants)`];
  for (const item of items.slice(0, 15)) {
    const sizeText = item.size ? ` / ${item.size}` : " / One Size";
    const flag = item.stock === 0 ? "[OUT OF STOCK]" : `[${item.stock} left]`;
    lines.push(`• ${item.productName} (${item.colorName}${sizeText}) ${flag}`);
  }
  if (items.length > 15) {
    lines.push(`...and ${items.length - 15} more variants.`);
  }
  lines.push(`Updated: ${timestampWib}`);
  return lines.join("\n");
}

export function formatRecentOrdersMessage(
  title: string,
  orders: RecentOrderInput[],
  timestampWib: string
): string {
  if (orders.length === 0) {
    return `${title}\nNo matching orders found.\nUpdated: ${timestampWib}`;
  }

  const lines = [title];
  orders.forEach((o, idx) => {
    lines.push(
      `${idx + 1}. #${o.orderNumber} — ${formatRupiah(o.total)} · ${o.status.replace("_", " ")} (${o.itemCount} pcs)`
    );
  });
  lines.push(`Updated: ${timestampWib}`);
  return lines.join("\n");
}

export function formatOrderDetailMessage(order: OrderDetailInput, timestampWib: string): string {
  const lines = [
    `ORDER #${order.orderNumber}`,
    `Status: ${order.status.replace("_", " ")} · Payment: ${order.paymentStatus}`,
    `Total: ${formatRupiah(order.total)}`,
  ];

  if (order.shippingCourier) {
    lines.push(
      `Dispatch: ${order.shippingCourier}${order.trackingNumber ? ` (${order.trackingNumber})` : ""}`
    );
  }

  lines.push("Items:");
  for (const item of order.items) {
    const sizeLabel = item.size ? `, Size ${item.size}` : "";
    lines.push(`• ${item.name} (${item.color}${sizeLabel}) x${item.quantity}`);
  }
  lines.push("Note: Recipient street address & phone omitted for privacy.");
  lines.push(`Updated: ${timestampWib}`);
  return lines.join("\n");
}
