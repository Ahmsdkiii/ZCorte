"use client";

import { useState } from "react";
import type { FC, FormEvent } from "react";
import {
  buildAdminProductPayload,
  type AdminProductDraft,
} from "@/models/domain/adminProductFormRules";
import type { AdminProductInput } from "@/validators/admin-product.schema";
import {
  PRODUCT_IMAGE_OPTIONS,
  ProductFormMediaFields,
} from "@/components/organisms/Admin/ProductFormMediaFields";

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: AdminProductInput) => void;
  isPending: boolean;
}

const INITIAL_DRAFT: AdminProductDraft = {
  name: "",
  price: 450_000,
  description: "",
  collectionSlug: "tactix",
  categorySlug: "outerwear",
  material: "Technical Weatherproof Shell",
  fit: "REGULAR",
  status: "ACTIVE",
  featured: false,
  colorName: "Graphite",
  swatchHex: "#2F3136",
  colorFamily: "NEUTRAL",
  imageUrl: PRODUCT_IMAGE_OPTIONS[0] ?? "/images/products/utility-overshirt-olive-front.webp",
  initialStock: 10,
};

const INPUT_CLASS =
  "w-full border border-control bg-surface px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none";

export const ProductFormModal: FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isPending,
}) => {
  const [draft, setDraft] = useState<AdminProductDraft>(INITIAL_DRAFT);

  if (!isOpen) return null;

  const update = <K extends keyof AdminProductDraft>(key: K, value: AdminProductDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(buildAdminProductPayload(draft));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto border border-line bg-surface p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
          <h3
            id="product-modal-title"
            className="text-sm font-bold tracking-wider text-ink uppercase"
          >
            Add New Studio Product
          </h3>
          <button type="button" onClick={onClose} className="text-xs text-muted hover:text-ink">
            Cancel
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label
              htmlFor="prod-name"
              className="mb-1 block text-[10px] font-semibold uppercase text-muted"
            >
              Product Name *
            </label>
            <input
              id="prod-name"
              required
              minLength={2}
              placeholder="e.g. Urban Tactical Shell"
              value={draft.name}
              onChange={(e) => update("name", e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prod-price"
                className="mb-1 block text-[10px] font-semibold uppercase text-muted"
              >
                Price (IDR) *
              </label>
              <input
                id="prod-price"
                type="number"
                required
                min={1000}
                step={1000}
                value={draft.price}
                onChange={(e) => update("price", Number(e.target.value))}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="prod-collection"
                className="mb-1 block text-[10px] font-semibold uppercase text-muted"
              >
                Collection
              </label>
              <select
                id="prod-collection"
                value={draft.collectionSlug}
                onChange={(e) => update("collectionSlug", e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="tactix">TACTIX</option>
                <option value="apextive">APEXTIVE</option>
                <option value="outdoor">OUTDOOR</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prod-category"
                className="mb-1 block text-[10px] font-semibold uppercase text-muted"
              >
                Category
              </label>
              <select
                id="prod-category"
                value={draft.categorySlug}
                onChange={(e) => update("categorySlug", e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="outerwear">Outerwear</option>
                <option value="tops">Tops</option>
                <option value="bottoms">Bottoms</option>
                <option value="accessories">Accessories (One Size)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="prod-fit"
                className="mb-1 block text-[10px] font-semibold uppercase text-muted"
              >
                Fit Silhouette
              </label>
              <select
                id="prod-fit"
                value={draft.fit}
                onChange={(e) => update("fit", e.target.value as AdminProductDraft["fit"])}
                className={INPUT_CLASS}
              >
                <option value="REGULAR">Regular Fit</option>
                <option value="SLIM">Slim Articulated</option>
                <option value="RELAXED">Relaxed Oversized</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="prod-material"
              className="mb-1 block text-[10px] font-semibold uppercase text-muted"
            >
              Fabric & Material *
            </label>
            <input
              id="prod-material"
              required
              value={draft.material}
              onChange={(e) => update("material", e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="prod-desc"
              className="mb-1 block text-[10px] font-semibold uppercase text-muted"
            >
              Description *
            </label>
            <textarea
              id="prod-desc"
              required
              rows={2}
              placeholder="Design intention and purpose..."
              value={draft.description}
              onChange={(e) => update("description", e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <ProductFormMediaFields
            draft={draft}
            inputClass={INPUT_CLASS}
            onUpdate={update}
            onSelectColorPreset={(preset) =>
              setDraft((prev) => ({
                ...prev,
                colorName: preset.name,
                swatchHex: preset.swatchHex,
                colorFamily: preset.family,
              }))
            }
          />

          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={onClose}
              className="border border-control px-4 py-2 text-[10px] font-semibold uppercase text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="border border-button bg-button px-5 py-2 text-[10px] font-semibold tracking-wider text-button-text uppercase hover:bg-button-hover disabled:opacity-50"
            >
              {isPending ? "CREATING..." : "CREATE PRODUCT"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
