"use client";

import { useMemo, useState, useTransition } from "react";
import type { FC } from "react";
import { useRouter } from "next/navigation";
import { adjustVariantStockAction } from "@/actions/admin-inventory.actions";
import type { AdminInventoryDataDTO, InventoryVariantDTO } from "@/models/types/admin-ops";
import { AdminSubpageHeader } from "@/components/organisms/Admin/AdminSubpageHeader";
import { InventoryAdjustPanel } from "@/components/organisms/Admin/Ops/InventoryAdjustPanel";
import { InventoryVariantRow } from "@/components/organisms/Admin/Ops/InventoryVariantRow";
import { notify } from "@/lib/notify";

interface AdminInventoryViewProps {
  initialData: AdminInventoryDataDTO;
}

export const AdminInventoryView: FC<AdminInventoryViewProps> = ({ initialData }) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState({ search: "", onlyLowStock: false });
  const [adjustForm, setAdjustForm] = useState({
    selected: null as InventoryVariantDTO | null,
    newStock: "0",
    threshold: "5",
    reason: "",
  });
  const [feedback, setFeedback] = useState<{ message: string | null; error: string | null }>({
    message: null,
    error: null,
  });

  const filteredVariants = useMemo(() => {
    const q = filter.search.trim().toLowerCase();
    const source = filter.onlyLowStock ? initialData.lowStockVariants : initialData.variants;
    return source.filter((v) => {
      if (!q) return true;
      return (
        v.sku.toLowerCase().includes(q) ||
        v.productName.toLowerCase().includes(q) ||
        v.colorName.toLowerCase().includes(q)
      );
    });
  }, [initialData.lowStockVariants, initialData.variants, filter]);

  const openAdjust = (variant: InventoryVariantDTO) => {
    setAdjustForm({
      selected: variant,
      newStock: String(variant.stock),
      threshold: String(variant.lowStockThreshold),
      reason: "",
    });
    setFeedback({ message: null, error: null });
  };

  const handleSave = () => {
    const { selected, newStock, threshold, reason } = adjustForm;
    if (!selected) return;
    setFeedback({ message: null, error: null });

    startTransition(async () => {
      const result = await adjustVariantStockAction({
        variantId: selected.id,
        expectedStock: selected.stock,
        newStock: Number.parseInt(newStock, 10),
        lowStockThreshold: Number.parseInt(threshold, 10),
        reason,
      });

      if (result.ok) {
        const msg = result.data.message;
        setFeedback({ message: msg, error: null });
        notify.success("Inventory Adjusted", msg);
        setAdjustForm((prev) => ({ ...prev, selected: null }));
        router.refresh();
      } else {
        const msg = result.message || "Failed to update inventory.";
        setFeedback({ message: null, error: msg });
        notify.error("Adjustment Failed", msg);
      }
    });
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AdminSubpageHeader
        activeSection="inventory"
        eyebrow="FR-023 / VARIANT LEDGER"
        title="Inventory Management"
        subtitle="Inspect per-variant stock, record manual adjustments with mandatory reasons, and review movement history."
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
        {feedback.message && (
          <div
            role="status"
            className="border border-status-success/40 bg-emerald-50 px-4 py-3 text-xs text-status-success"
          >
            {feedback.message}
          </div>
        )}
        {feedback.error && (
          <div
            role="alert"
            className="border border-status-error/40 bg-red-50 px-4 py-3 text-xs text-status-error"
          >
            {feedback.error}
          </div>
        )}

        {adjustForm.selected && (
          <InventoryAdjustPanel
            variant={adjustForm.selected}
            newStock={adjustForm.newStock}
            setNewStock={(newStock) => setAdjustForm((prev) => ({ ...prev, newStock }))}
            threshold={adjustForm.threshold}
            setThreshold={(threshold) => setAdjustForm((prev) => ({ ...prev, threshold }))}
            reason={adjustForm.reason}
            setReason={(reason) => setAdjustForm((prev) => ({ ...prev, reason }))}
            onSave={handleSave}
            onClose={() => setAdjustForm((prev) => ({ ...prev, selected: null }))}
            isPending={isPending}
          />
        )}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              placeholder="Search SKU, product, or color..."
              value={filter.search}
              onChange={(e) => setFilter((prev) => ({ ...prev, search: e.target.value }))}
              className="w-full border border-control bg-surface-raised px-3 py-2 text-xs sm:w-72"
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={filter.onlyLowStock}
                onChange={(e) => setFilter((prev) => ({ ...prev, onlyLowStock: e.target.checked }))}
              />
              <span>Show Low / Out-of-Stock Only</span>
            </label>
          </div>

          <div className="overflow-x-auto border border-line bg-surface-raised">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface text-[10px] font-semibold tracking-wider uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Variant</th>
                  <th className="px-4 py-3 text-center">Stock</th>
                  <th className="px-4 py-3 text-center">Threshold</th>
                  <th className="px-4 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredVariants.map((variant) => (
                  <InventoryVariantRow key={variant.id} variant={variant} onAdjust={openAdjust} />
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-base font-bold uppercase text-ink">
            Recent Inventory Movements ({initialData.movements.length})
          </h2>
          <div className="divide-y divide-line border border-line bg-surface-raised">
            {initialData.movements.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-mono text-[11px] font-semibold text-ink">{m.sku}</span>
                  <span className="ml-2 text-muted">{m.productName}</span>
                  <p className="text-[11px] text-muted">
                    [{m.type}] {m.reason} — by {m.actorName}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`font-mono text-xs font-bold ${
                      m.delta >= 0 ? "text-status-success" : "text-status-error"
                    }`}
                  >
                    {m.delta > 0 ? `+${m.delta}` : m.delta}
                  </span>
                  <p className="text-[10px] tabular-nums text-muted">
                    {new Date(m.createdAt).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
