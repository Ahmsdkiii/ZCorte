import type { ShippingMethodId } from "../types/checkout";

export interface OrderLineForTotal {
  unitPrice: number;
  quantity: number;
}

export interface OrderTotals {
  subtotal: number;
  shippingCost: number;
  total: number;
}

export const ORDER_NUMBER_PREFIX = "ZCT";

export const SHIPPING_COSTS = {
  standard: 0,
  express: 45_000,
} satisfies Record<ShippingMethodId, number>;

function assertNonNegativeSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
}

export function calculateTotals(
  items: readonly OrderLineForTotal[],
  shippingCost: number
): OrderTotals {
  assertNonNegativeSafeInteger(shippingCost, "Shipping cost");

  let subtotal = 0;
  for (const item of items) {
    assertNonNegativeSafeInteger(item.unitPrice, "Unit price");
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new RangeError("Quantity must be a positive safe integer.");
    }

    const lineTotal = item.unitPrice * item.quantity;
    assertNonNegativeSafeInteger(lineTotal, "Line total");
    subtotal += lineTotal;
    assertNonNegativeSafeInteger(subtotal, "Subtotal");
  }

  const total = subtotal + shippingCost;
  assertNonNegativeSafeInteger(total, "Order total");

  return { subtotal, shippingCost, total };
}

export function orderPeriod(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "2-digit",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  if (!year || !month) {
    throw new RangeError("Unable to determine the order period.");
  }

  return `${year}${month}`;
}

export function formatOrderNumber(
  prefix = ORDER_NUMBER_PREFIX,
  period: string,
  seq: number
): string {
  if (!prefix.trim()) {
    throw new RangeError("Order number prefix must not be empty.");
  }
  if (!/^\d{4}$/.test(period) || Number(period.slice(2)) < 1 || Number(period.slice(2)) > 12) {
    throw new RangeError("Order period must be a valid YYMM value.");
  }
  if (!Number.isSafeInteger(seq) || seq < 1) {
    throw new RangeError("Order sequence must be a positive safe integer.");
  }

  return `${prefix.trim()}-${period}-${String(seq).padStart(4, "0")}`;
}

export function shippingCostFor(shippingId: ShippingMethodId): number {
  return SHIPPING_COSTS[shippingId];
}
