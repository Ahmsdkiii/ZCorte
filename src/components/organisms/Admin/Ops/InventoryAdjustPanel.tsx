import type { FC } from "react";
import type { InventoryVariantDTO } from "@/models/types/admin-ops";

interface InventoryAdjustPanelProps {
  variant: InventoryVariantDTO;
  newStock: string;
  setNewStock: (val: string) => void;
  threshold: string;
  setThreshold: (val: string) => void;
  reason: string;
  setReason: (val: string) => void;
  onSave: () => void;
  onClose: () => void;
  isPending: boolean;
}

export const InventoryAdjustPanel: FC<InventoryAdjustPanelProps> = ({
  variant,
  newStock,
  setNewStock,
  threshold,
  setThreshold,
  reason,
  setReason,
  onSave,
  onClose,
  isPending,
}) => {
  return (
    <section className="space-y-4 border border-ink bg-surface-raised p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold tracking-wider uppercase text-ink">
          Adjust Stock — {variant.productName} ({variant.sku})
        </h2>
        <button type="button" onClick={onClose} className="text-xs text-muted hover:text-ink">
          Close
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="inv-new-stock"
            className="mb-1 block text-[10px] font-semibold uppercase text-muted"
          >
            New Stock (Current: {variant.stock})
          </label>
          <input
            id="inv-new-stock"
            type="number"
            min={0}
            value={newStock}
            onChange={(e) => setNewStock(e.target.value)}
            className="w-full border border-control bg-surface px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label
            htmlFor="inv-threshold"
            className="mb-1 block text-[10px] font-semibold uppercase text-muted"
          >
            Low-Stock Threshold
          </label>
          <input
            id="inv-threshold"
            type="number"
            min={0}
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="w-full border border-control bg-surface px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label
            htmlFor="inv-reason"
            className="mb-1 block text-[10px] font-semibold uppercase text-muted"
          >
            Reason (Min. 3 Chars)
          </label>
          <input
            id="inv-reason"
            placeholder="e.g. Studio restock batch #2"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full border border-control bg-surface px-3 py-1.5 text-xs"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="border border-control px-3 py-1.5 text-[10px] font-semibold uppercase text-muted"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={onSave}
          className="border border-button bg-button px-4 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-button-text hover:bg-button-hover disabled:opacity-50"
        >
          {isPending ? "SAVING..." : "COMMIT ADJUSTMENT"}
        </button>
      </div>
    </section>
  );
};

