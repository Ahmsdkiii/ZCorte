"use client";

import type { FC } from "react";
import { Check, ShoppingBag } from "lucide-react";
import type { OutfitSuggestion } from "@/models/domain/outfitRules";
import type { ProductCollection } from "@/models/types/product";
import { useCompleteTheLookViewModel } from "@/hooks/useCompleteTheLookViewModel";
import { CompleteTheLookCard } from "@/components/organisms/ProductDetailView/CompleteTheLookCard";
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

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {suggestions.map((suggestion) => (
          <CompleteTheLookCard
            key={suggestion.product.id}
            suggestion={suggestion}
            selection={getSelection(suggestion)}
            isAdded={Boolean(addedIds[suggestion.product.id])}
            onSelectColor={selectColor}
            onSelectSize={selectSize}
            onQuickAdd={handleQuickAdd}
          />
        ))}
      </div>
    </section>
  );
};
