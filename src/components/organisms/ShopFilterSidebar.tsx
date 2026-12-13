"use client";

import React from "react";
import { CatalogFilterOptions, ProductColorId, ProductSize } from "@/models/types/product";
import {
  FilterCategorySection,
  FilterColorSection,
  FilterPriceSection,
  FilterSizeSection,
} from "@/components/organisms/ShopFilterGroups";
import { cn } from "@/lib/utils";

interface ShopFilterSidebarProps {
  filterOptions: CatalogFilterOptions;
  activeCategory: string;
  onSelectCategory: (category: string) => void;
  activeSize: ProductSize | "all";
  onSelectSize: (size: ProductSize | "all") => void;
  activeColor: ProductColorId | "all";
  onSelectColor: (color: ProductColorId | "all") => void;
  activePricePreset: string | "all";
  onSelectPricePreset: (preset: string | "all") => void;
  hasActiveFilters: boolean;
  onClearAll: () => void;
  className?: string;
}

export function ShopFilterSidebar({
  filterOptions,
  activeCategory,
  onSelectCategory,
  activeSize,
  onSelectSize,
  activeColor,
  onSelectColor,
  activePricePreset,
  onSelectPricePreset,
  hasActiveFilters,
  onClearAll,
  className,
}: ShopFilterSidebarProps) {
  return (
    <aside
      aria-label="Filter catalog"
      className={cn("flex flex-col gap-8 text-[11px] tracking-[0.06em]", className)}
    >
      <div className="flex items-center justify-between border-b border-line pb-3">
        <span className="text-[10px] font-bold tracking-[0.14em] text-ink uppercase">FILTERS</span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="cursor-pointer text-[10px] tracking-[0.08em] text-muted underline underline-offset-4 transition-colors hover:text-ink"
          >
            RESET ALL
          </button>
        )}
      </div>

      <FilterCategorySection
        categories={filterOptions.categories}
        activeCategory={activeCategory}
        onSelectCategory={onSelectCategory}
      />
      <FilterSizeSection
        sizes={filterOptions.sizes}
        activeSize={activeSize}
        onSelectSize={onSelectSize}
      />
      <FilterColorSection
        colors={filterOptions.colors}
        activeColor={activeColor}
        onSelectColor={onSelectColor}
      />
      <FilterPriceSection
        activePricePreset={activePricePreset}
        onSelectPricePreset={onSelectPricePreset}
      />
    </aside>
  );
}
