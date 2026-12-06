"use client";

import type { FC } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Plus, ShoppingBag } from "lucide-react";
import type { OutfitSuggestion } from "@/models/domain/outfitRules";
import { getAvailableSizes, getProductColor, getProductStock } from "@/models/domain/productRules";
import type { ProductCollection } from "@/models/types/product";
import { useCompleteTheLookViewModel } from "@/hooks/useCompleteTheLookViewModel";
import { formatIDR } from "@/lib/utils";

interface CompleteTheLookSectionProps {
  baseCollection: ProductCollection;
  suggestions: OutfitSuggestion[];
}

export const CompleteTheLookSection: FC<CompleteTheLookSectionProps> = ({
  baseCollection,
  suggestions,
}) => {
  const {
    getSelection,
    selectColor,
    selectSize,
    handleQuickAdd,
    handleAddAll,
    addedIds,
    addedAll,
    totalBundlePrice,
  } = useCompleteTheLookViewModel(suggestions);

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="complete-the-look-heading"
      data-collection={baseCollection}
      className="mt-24 border-t border-line pt-[76px] md:mt-32 md:pt-[100px]"
    >
      {/* SECTION HEADER & ADD ALL BAR */}
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow text-muted">ZCORTÉ / COMPLETE THE LOOK</p>
          <h2
            id="complete-the-look-heading"
            className="mt-2 font-display text-[clamp(32px,5vw,64px)] font-bold tracking-[-0.04em] uppercase text-ink"
          >
            Built to Layer <span className="text-muted">Together.</span>
          </h2>
          <p className="mt-2 max-w-xl text-xs text-muted">
            Deterministic complementary silhouettes selected from live in-stock inventory to pair
            with this piece.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 border border-line bg-surface-raised p-4">
          <div>
            <span className="eyebrow block text-[8px] text-muted">
              COMPLEMENTARY SET ({suggestions.length} ITEMS)
            </span>
            <strong className="mt-0.5 block font-display text-lg font-bold tabular-nums text-ink">
              {formatIDR(totalBundlePrice)}
            </strong>
          </div>
          <button
            type="button"
            onClick={handleAddAll}
            className="inline-flex min-h-11 items-center gap-2 border border-button bg-button px-5 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-button-text transition-colors hover:bg-button-hover"
          >
            {addedAll ? <Check size={14} /> : <ShoppingBag size={14} />}
            <span>{addedAll ? "ADDED TO BAG" : `ADD ALL (${suggestions.length})`}</span>
          </button>
        </div>
      </div>

      {/* COMPLEMENTARY SLOT CARDS */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {suggestions.map((suggestion) => {
          const { product } = suggestion;
          const selection = getSelection(suggestion);
          const activeColor = getProductColor(product, selection.colorId);
          const availableSizes = getAvailableSizes(product, selection.colorId);
          const currentStock = getProductStock(product, selection.colorId, selection.size);
          const isAdded = Boolean(addedIds[product.id]);

          return (
            <article
              key={product.id}
              className="flex flex-col justify-between border border-line bg-surface-raised transition-colors hover:border-ink/60"
            >
              <div>
                {/* SLOT & REASON HEADER */}
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                  <span className="eyebrow text-[8px] text-muted">{suggestion.slotLabel}</span>
                  <span className="border border-line bg-surface px-2 py-0.5 text-[9px] font-semibold tracking-wider text-ink">
                    {suggestion.reason}
                  </span>
                </div>

                {/* IMAGE */}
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

                {/* DETAILS */}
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

                  {/* INLINE COLOR SWATCHES */}
                  <div className="flex items-center gap-2">
                    {product.colors.map((color) => {
                      const active = color.id === selection.colorId;
                      return (
                        <button
                          key={color.id}
                          type="button"
                          onClick={() => selectColor(suggestion, color.id)}
                          aria-label={`Select ${color.name} for ${product.name}`}
                          aria-pressed={active}
                          className={`h-5 w-5 border p-0.5 transition-all ${
                            active ? "border-ink scale-105" : "border-line hover:border-muted"
                          }`}
                        >
                          <span
                            className="block h-full w-full"
                            style={{ backgroundColor: color.swatch }}
                          />
                        </button>
                      );
                    })}
                    <span className="text-[10px] text-muted">{activeColor.name}</span>
                  </div>

                  {/* INLINE SIZE SELECTOR */}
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
                            onClick={() => selectSize(product.id, size)}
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

              {/* QUICK ADD BUTTON */}
              <div className="border-t border-line p-4">
                <button
                  type="button"
                  disabled={currentStock <= 0}
                  onClick={() => handleQuickAdd(suggestion)}
                  className="flex w-full min-h-10 items-center justify-center gap-1.5 border border-ink bg-surface px-4 py-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-ink transition-colors hover:bg-ink hover:text-surface-raised disabled:opacity-40"
                >
                  {isAdded ? <Check size={13} /> : <Plus size={13} />}
                  <span>
                    {currentStock <= 0 ? "SOLD OUT" : isAdded ? "ADDED TO BAG" : "ADD TO BAG"}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

