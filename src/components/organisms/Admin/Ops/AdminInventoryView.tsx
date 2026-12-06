"use client";

import { useMemo, useState, useTransition } from "react";
import type { FC } from "react";
import { useRouter } from "next/navigation";
import { adjustVariantStockAction } from "@/actions/admin-inventory.actions";
import type { AdminInventoryDataDTO, InventoryVariantDTO } from "@/models/types/admin-ops";
import { AdminSubpageHeader } from "@/components/organisms/Admin/AdminSubpageHeader";
import { InventoryAdjustPanel } from "@/components/organisms/Admin/Ops/InventoryAdjustPanel";
import { notify } from "@/lib/notify";

interface AdminInventoryViewProps {
  initialData: AdminInventoryDataDTO;
}

export const AdminInventoryView: FC<AdminInventoryViewProps> = ({ initialData }) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [selected, setSelected] = useState<InventoryVariantDTO | null>(null);
  const [newStock, setNewStock] = useState("0");
  const [threshold, setThreshold] = useState("5");
  const [reason, setReason] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredVariants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialData.variants.filter((v) => {
      if (onlyLowStock && v.stock > v.lowStockThreshold) return false;
      if (!q) return true;
      return (
        v.sku.toLowerCase().includes(q) ||
        v.productName.toLowerCase().includes(q) ||
        v.colorName.toLowerCase().includes(q)
      );
    });
  }, [initialData.variants, onlyLowStock, search]);

  const openAdjust = (variant: InventoryVariantDTO) => {
    setSelected(variant);
    setNewStock(String(variant.stock));
    setThreshold(String(variant.lowStockThreshold));
    setReason("");
    setError(null);
    setMessage(null);
  };

  const handleSave = () => {
    if (!selected) return;
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const result = await adjustVariantStockAction({
        variantId: selected.id,
        newStock: Number.parseInt(newStock, 10),
        lowStockThreshold: Number.parseInt(threshold, 10),
        reason,
      });

      if (result.success) {
        const msg = result.message || "Inventory updated.";
        setMessage(msg);
        notify.success("Inventory Adjusted", msg);
        setSelected(null);
        router.refresh();
      } else {
        const msg = result.error || "Failed to update inventory.";
        setError(msg);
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
        {message && (
          <div
            role="status"
            className="border border-status-success/40 bg-emerald-50 px-4 py-3 text-xs text-status-success"
          >
            {message}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="border border-status-error/40 bg-red-50 px-4 py-3 text-xs text-status-error"
          >
            {error}
          </div>
        )}

        {selected && (
          <InventoryAdjustPanel
            variant={selected}
            newStock={newStock}
            setNewStock={setNewStock}
            threshold={threshold}
            setThreshold={setThreshold}
            reason={reason}
            setReason={setReason}
            onSave={handleSave}
            onClose={() => setSelected(null)}
            isPending={isPending}
          />
        )}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              placeholder="Search SKU, product, or color..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-control bg-surface-raised px-3 py-2 text-xs sm:w-72"
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={onlyLowStock}
                onChange={(e) => setOnlyLowStock(e.target.checked)}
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
                {filteredVariants.map((v) => (
                  <tr key={v.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-ink">
                      {v.sku}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">{v.productName}</td>
                    <td className="px-4 py-3 text-muted">
                      {v.colorName} · {v.size ?? "One Size"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          v.stock === 0
                            ? "bg-red-100 text-status-error"
                            : v.stock <= v.lowStockThreshold
                              ? "bg-amber-100 text-amber-900"
                              : "bg-surface text-ink"
                        }`}
                      >
                        {v.stock}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums text-muted">
                      {v.lowStockThreshold}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => openAdjust(v)}
                        className="border border-control bg-surface px-2.5 py-1 text-[10px] font-semibold uppercase text-ink hover:border-ink"
                      >
                        Adjust
                      </button>
                    </td>
                  </tr>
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
