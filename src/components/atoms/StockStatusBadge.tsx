"use client";

import type { StockStatus } from "@/models/domain/productRules";
import { cn } from "@/lib/utils";

interface StockStatusBadgeProps {
  stockStatus: StockStatus;
  currentStock: number;
  inStockLabel?: string;
  compact?: boolean;
}

const BADGE_STYLE_BY_STATUS: Record<StockStatus, string> = {
  in_stock: "border border-line bg-surface-raised text-ink",
  low_stock: "border border-amber-500/30 bg-amber-500/10 text-amber-700",
  out_of_stock: "border border-red-500/30 bg-red-500/10 text-red-700",
};

export function StockStatusBadge({
  stockStatus,
  currentStock,
  inStockLabel = "IN STOCK",
  compact = false,
}: StockStatusBadgeProps) {
  const lowLabel = compact
    ? `LOW STOCK (${currentStock} LEFT)`
    : `LOW STOCK — ONLY ${currentStock} LEFT`;
  const label =
    stockStatus === "in_stock"
      ? inStockLabel
      : stockStatus === "low_stock"
        ? lowLabel
        : "OUT OF STOCK";

  return (
    <span
      className={cn(
        "font-semibold tracking-[0.1em] uppercase",
        compact ? "px-2 py-0.5 text-[8px]" : "px-2.5 py-1 text-[9px]",
        BADGE_STYLE_BY_STATUS[stockStatus]
      )}
      aria-live="polite"
    >
      {label}
    </span>
  );
}

