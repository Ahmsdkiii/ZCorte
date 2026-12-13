"use client";

import type { FC } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import type { OutfitSuggestion } from "@/models/domain/outfitRules";
import { getAvailableSizes, getProductColor, getProductStock } from "@/models/domain/productRules";
import type { ProductColorId, ProductSize } from "@/models/types/product";
import type { OutfitItemSelection } from "@/hooks/useCompleteTheLookViewModel";
import { formatIDR } from "@/lib/utils";

interface CompleteTheLookCardProps {
  suggestion: OutfitSuggestion;
  selection: OutfitItemSelection;
  isAdded: boolean;
  onSelectColor: (suggestion: OutfitSuggestion, colorId: ProductColorId) => void;
  onSelectSize: (productId: string, size: ProductSize) => void;
  onQuickAdd: (suggestion: OutfitSuggestion) => void;
}

export const CompleteTheLookCard: FC<CompleteTheLookCardProps> = ({
  suggestion,
  selection,
  isAdded,
  onSelectColor,
  onSelectSize,
  onQuickAdd,
}) => {
  const { product } = suggestion;
  const activeColor = getProductColor(product, selection.colorId);
  const availableSizes = getAvailableSizes(product, selection.colorId);
  const currentStock = getProductStock(product, selection.colorId, selection.size);

  return (
    <article className="flex flex-col justify-between border border-line bg-surface-raised transition-colors hover:border-ink/60">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <span className="eyebrow text-[8px] text-muted">{suggestion.slotLabel}</span>
          <span className="border border-line bg-surface px-2 py-0.5 text-[9px] font-semibold tracking-wider text-ink">
            {suggestion.reason}
          </span>
        </div>

        <Link
          href={`/shop/${product.slug}`}
          className="relative block aspect-4/5 w-full overflow-hidden bg-surface"
        >
          <Image
            src={activeColor.images.front}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition-transform duration-500 hover:scale-[1.03]"
          />
        </Link>

        <div className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <Link
              href={`/shop/${product.slug}`}
              className="font-display text-sm font-bold tracking-tight uppercase text-ink hover:underline"
            >
              {product.name}
            </Link>
            <span className="shrink-0 text-xs font-semibold tabular-nums text-ink">
              {formatIDR(product.price)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {product.colors.map((color) => {
              const active = color.id === selection.colorId;
              return (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => onSelectColor(suggestion, color.id)}
                  aria-label={`Select ${color.name} for ${product.name}`}
                  aria-pressed={active}
                  className={`h-5 w-5 border p-0.5 transition-all ${
                    active ? "scale-105 border-ink" : "border-line hover:border-muted"
                  }`}
                >
                  <span className="block h-full w-full" style={{ backgroundColor: color.swatch }} />
                </button>
              );
            })}
            <span className="text-[10px] text-muted">{activeColor.name}</span>
          </div>

          {product.sizes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select size">
              {product.sizes.map((size) => {
                const isAvailable = availableSizes.includes(size);
                const isSelected = selection.size === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => onSelectSize(product.id, size)}
                    className={`min-w-8 border px-2 py-1 text-[10px] font-semibold uppercase transition-colors ${
                      isSelected
                        ? "border-cinematic-bg bg-cinematic-bg text-cinematic-text"
                        : isAvailable
                          ? "border-line bg-surface text-ink hover:border-ink"
                          : "border-line/50 bg-surface/40 text-muted/40 line-through"
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="inline-block border border-line bg-surface px-2 py-1 text-[10px] font-semibold uppercase text-muted">
              One Size
            </span>
          )}
        </div>
      </div>

      <div className="border-t border-line p-4">
        <button
          type="button"
          disabled={currentStock <= 0}
          onClick={() => onQuickAdd(suggestion)}
          className="flex min-h-10 w-full items-center justify-center gap-1.5 border border-ink bg-surface px-4 py-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-ink transition-colors hover:bg-ink hover:text-surface-raised disabled:opacity-40"
        >
          {isAdded ? <Check size={13} /> : <Plus size={13} />}
          <span>{currentStock <= 0 ? "SOLD OUT" : isAdded ? "ADDED TO BAG" : "ADD TO BAG"}</span>
        </button>
      </div>
    </article>
  );
};
