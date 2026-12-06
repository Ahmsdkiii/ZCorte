"use client";

import React from "react";
import {
  CatalogCategoryOption,
  CatalogColorOption,
  CatalogFilterOptions,
  ProductColorId,
  ProductSize,
} from "@/models/types/product";
import { PRICE_RANGE_PRESETS, PriceRangePreset } from "@/models/domain/productRules";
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

function FilterCategorySection({
  categories,
  activeCategory,
  onSelectCategory,
}: {
  categories: CatalogCategoryOption[];
  activeCategory: string;
  onSelectCategory: (category: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2 text-[10px] font-bold tracking-[0.12em] text-muted uppercase">
        CATEGORY
      </legend>
      <button
        type="button"
        onClick={() => onSelectCategory("all")}
        aria-pressed={activeCategory === "all"}
        className={cn(
          "flex min-h-8 items-center justify-between text-left transition-colors cursor-pointer",
          activeCategory === "all" ? "font-bold text-ink" : "text-muted hover:text-ink"
        )}
      >
        <span>All Categories</span>
        {activeCategory === "all" && <span className="text-[10px]">•</span>}
      </button>
      {categories.map((cat) => {
        const isSelected = activeCategory === cat.slug;
        return (
          <button
            key={cat.slug}
            type="button"
            onClick={() => onSelectCategory(isSelected ? "all" : cat.slug)}
            aria-pressed={isSelected}
            className={cn(
              "flex min-h-8 items-center justify-between text-left transition-colors cursor-pointer",
              isSelected ? "font-bold text-ink" : "text-muted hover:text-ink"
            )}
          >
            <span>{cat.name}</span>
            {isSelected && <span className="text-[10px]">•</span>}
          </button>
        );
      })}
    </fieldset>
  );
}

function FilterSizeSection({
  sizes,
  activeSize,
  onSelectSize,
}: {
  sizes: ProductSize[];
  activeSize: ProductSize | "all";
  onSelectSize: (size: ProductSize | "all") => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3 border-t border-line/60 pt-6">
      <legend className="mb-2 text-[10px] font-bold tracking-[0.12em] text-muted uppercase">
        SIZE
      </legend>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by size">
        <button
          type="button"
          onClick={() => onSelectSize("all")}
          aria-pressed={activeSize === "all"}
          className={cn(
            "flex h-9 min-w-9 items-center justify-center border px-2.5 text-[10px] font-medium transition-colors cursor-pointer",
            activeSize === "all"
              ? "border-ink bg-ink text-surface"
              : "border-line bg-surface text-muted hover:border-ink hover:text-ink"
          )}
        >
          ALL
        </button>
        {sizes.map((size) => {
          const isSelected = activeSize === size;
          return (
            <button
              key={size}
              type="button"
              onClick={() => onSelectSize(isSelected ? "all" : size)}
              aria-pressed={isSelected}
              className={cn(
                "flex h-9 min-w-9 items-center justify-center border px-2.5 text-[10px] font-medium transition-colors cursor-pointer",
                isSelected
                  ? "border-ink bg-ink text-surface"
                  : "border-line bg-surface text-muted hover:border-ink hover:text-ink"
              )}
            >
              {size}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function FilterColorSection({
  colors,
  activeColor,
  onSelectColor,
}: {
  colors: CatalogColorOption[];
  activeColor: ProductColorId | "all";
  onSelectColor: (color: ProductColorId | "all") => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3 border-t border-line/60 pt-6">
      <legend className="mb-2 text-[10px] font-bold tracking-[0.12em] text-muted uppercase">
        COLOR
      </legend>
      <div className="flex flex-col gap-2" role="group" aria-label="Filter by color">
        <button
          type="button"
          onClick={() => onSelectColor("all")}
          aria-pressed={activeColor === "all"}
          className={cn(
            "flex min-h-8 items-center gap-2.5 text-left transition-colors cursor-pointer",
            activeColor === "all" ? "font-bold text-ink" : "text-muted hover:text-ink"
          )}
        >
          <span className="h-3 w-3 rounded-full border border-line bg-surface-raised" />
          <span>All Colors</span>
        </button>
        {colors.map((color) => {
          const isSelected = activeColor === color.id;
          return (
            <button
              key={color.id}
              type="button"
              onClick={() => onSelectColor(isSelected ? "all" : color.id)}
              aria-pressed={isSelected}
              className={cn(
                "flex min-h-8 items-center gap-2.5 text-left transition-colors cursor-pointer",
                isSelected ? "font-bold text-ink" : "text-muted hover:text-ink"
              )}
            >
              <span
                className="h-3 w-3 rounded-full border border-line"
                style={{ backgroundColor: color.swatch }}
              />
              <span>{color.name}</span>
              {isSelected && <span className="ml-auto text-[10px]">•</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function FilterPriceSection({
  activePricePreset,
  onSelectPricePreset,
}: {
  activePricePreset: string | "all";
  onSelectPricePreset: (preset: string | "all") => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2.5 border-t border-line/60 pt-6">
      <legend className="mb-2 text-[10px] font-bold tracking-[0.12em] text-muted uppercase">
        PRICE RANGE
      </legend>
      <button
        type="button"
        onClick={() => onSelectPricePreset("all")}
        aria-pressed={activePricePreset === "all"}
        className={cn(
          "flex min-h-8 items-center justify-between text-left transition-colors cursor-pointer",
          activePricePreset === "all" ? "font-bold text-ink" : "text-muted hover:text-ink"
        )}
      >
        <span>All Prices</span>
        {activePricePreset === "all" && <span className="text-[10px]">•</span>}
      </button>
      {PRICE_RANGE_PRESETS.map((preset: PriceRangePreset) => {
        const isSelected = activePricePreset === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPricePreset(isSelected ? "all" : preset.id)}
            aria-pressed={isSelected}
            className={cn(
              "flex min-h-8 items-center justify-between text-left transition-colors cursor-pointer",
              isSelected ? "font-bold text-ink" : "text-muted hover:text-ink"
            )}
          >
            <span>{preset.label}</span>
            {isSelected && <span className="text-[10px]">•</span>}
          </button>
        );
      })}
    </fieldset>
  );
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
            className="text-[10px] tracking-[0.08em] text-muted underline underline-offset-4 transition-colors hover:text-ink cursor-pointer"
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
