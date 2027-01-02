"use client";

import type { FC } from "react";
import { getRegisteredProductAssets, isRegisteredProductAsset } from "@/models/data/productAssets";
import type { AdminProductDraft } from "@/models/domain/adminProductFormRules";

export const PRODUCT_IMAGE_OPTIONS = getRegisteredProductAssets().filter((url) =>
  url.startsWith("/images/products/")
);

const COLOR_PRESETS: ReadonlyArray<{
  name: string;
  swatchHex: string;
  family: AdminProductDraft["colorFamily"];
}> = [
  { name: "Graphite", swatchHex: "#2F3136", family: "NEUTRAL" },
  { name: "Olive", swatchHex: "#555B4A", family: "EARTH" },
  { name: "Slate", swatchHex: "#64748B", family: "COOL" },
  { name: "Sand", swatchHex: "#C2B280", family: "WARM" },
];

interface ProductFormMediaFieldsProps {
  draft: AdminProductDraft;
  inputClass: string;
  onUpdate: <K extends keyof AdminProductDraft>(key: K, value: AdminProductDraft[K]) => void;
  onSelectColorPreset: (preset: {
    name: string;
    swatchHex: string;
    family: AdminProductDraft["colorFamily"];
  }) => void;
}

export const ProductFormMediaFields: FC<ProductFormMediaFieldsProps> = ({
  draft,
  inputClass,
  onUpdate,
  onSelectColorPreset,
}) => (
  <>
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label
          htmlFor="prod-color"
          className="mb-1 block text-[10px] font-semibold uppercase text-muted"
        >
          Primary Color
        </label>
        <select
          id="prod-color"
          value={draft.colorName}
          onChange={(e) => {
            const preset = COLOR_PRESETS.find((c) => c.name === e.target.value);
            if (preset) onSelectColorPreset(preset);
          }}
          className={inputClass}
        >
          {COLOR_PRESETS.map((preset) => (
            <option key={preset.name} value={preset.name}>
              {preset.name} ({preset.swatchHex})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="prod-stock"
          className="mb-1 block text-[10px] font-semibold uppercase text-muted"
        >
          Initial Stock / Size
        </label>
        <input
          id="prod-stock"
          type="number"
          required
          min={0}
          max={10000}
          value={draft.initialStock}
          onChange={(e) => onUpdate("initialStock", Number(e.target.value))}
          className={inputClass}
        />
      </div>
    </div>

    <div>
      <label
        htmlFor="prod-image"
        className="mb-1 block text-[10px] font-semibold uppercase text-muted"
      >
        Registered Product Image (R0 Asset)
      </label>
      <select
        id="prod-image"
        value={draft.imageUrl}
        onChange={(e) => {
          if (isRegisteredProductAsset(e.target.value)) {
            onUpdate("imageUrl", e.target.value);
          }
        }}
        className={inputClass}
      >
        {PRODUCT_IMAGE_OPTIONS.map((url) => (
          <option key={url} value={url}>
            {url.replace("/images/products/", "")}
          </option>
        ))}
      </select>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-3">
      <select
        aria-label="Publication Status"
        value={draft.status}
        onChange={(e) => onUpdate("status", e.target.value as "ACTIVE" | "DRAFT")}
        className="border border-control bg-surface px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
      >
        <option value="ACTIVE">ACTIVE (Published)</option>
        <option value="DRAFT">DRAFT (Unpublished)</option>
      </select>

      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
        <input
          type="checkbox"
          checked={draft.featured}
          onChange={(e) => onUpdate("featured", e.target.checked)}
        />
        <span>Featured on Storefront</span>
      </label>
    </div>
  </>
);
