import type { FC } from "react";
import type { InventoryVariantDTO } from "@/models/types/admin-ops";

interface InventoryVariantRowProps {
  variant: InventoryVariantDTO;
  onAdjust: (variant: InventoryVariantDTO) => void;
}

function getStockBadgeClass(stock: number, threshold: number): string {
  if (stock === 0) return "bg-red-100 text-status-error";
  if (stock <= threshold) return "bg-amber-100 text-amber-900";
  return "bg-surface text-ink";
}

export const InventoryVariantRow: FC<InventoryVariantRowProps> = ({ variant, onAdjust }) => {
  return (
    <tr className="hover:bg-surface/60">
      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-ink">{variant.sku}</td>
      <td className="px-4 py-3 font-medium text-ink">{variant.productName}</td>
      <td className="px-4 py-3 text-muted">
        {variant.colorName} · {variant.size ?? "One Size"}
      </td>
      <td className="px-4 py-3 text-center">
        <span
          className={`inline-block px-2 py-0.5 text-[10px] font-bold tabular-nums ${getStockBadgeClass(
            variant.stock,
            variant.lowStockThreshold
          )}`}
        >
          {variant.stock}
        </span>
      </td>
      <td className="px-4 py-3 text-center tabular-nums text-muted">{variant.lowStockThreshold}</td>
      <td className="px-4 py-3 text-center">
        <button
          type="button"
          onClick={() => onAdjust(variant)}
          className="border border-control bg-surface px-2.5 py-1 text-[10px] font-semibold uppercase text-ink hover:border-ink"
        >
          Adjust
        </button>
      </td>
    </tr>
  );
};
