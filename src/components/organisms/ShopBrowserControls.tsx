"use client";

import React from "react";
import {
  CatalogCollectionOption,
  CatalogFilterOptions,
  ProductSortOption,
} from "@/models/types/product";
import { ShopViewModel } from "@/hooks/useShopViewModel";
import { ShopFilterSidebar } from "@/components/organisms/ShopFilterSidebar";
import { cn } from "@/lib/utils";

export function ShopControlsBar({
  collections,
  vm,
}: {
  collections: CatalogCollectionOption[];
  vm: ShopViewModel;
}) {
  const tabs = [{ slug: "all", name: "ALL COLLECTIONS", accentColor: "" }, ...collections];

  return (
    <div className="grid border-y border-line md:grid-cols-[1fr_auto] md:items-stretch">
      <nav
        aria-label="Filter by collection"
        className="no-scrollbar flex w-full justify-between gap-4 overflow-x-auto md:justify-start md:gap-8"
      >
        {tabs.map((c) => {
          const isActive = vm.activeCollection === c.slug;
          return (
            <button
              key={c.slug}
              type="button"
              onClick={() => vm.setActiveCollection(c.slug)}
              aria-pressed={isActive}
              {...(c.slug !== "all" ? { "data-collection": c.slug } : {})}
              className={cn(
                "relative min-h-12 cursor-pointer py-2 text-[10px] tracking-[0.1em] whitespace-nowrap transition-colors md:min-h-16 md:text-[11px]",
                isActive
                  ? "font-semibold text-ink after:absolute after:inset-x-0 after:bottom-[-1px] after:h-0.5 after:bg-[var(--accent)]"
                  : "text-muted hover:text-ink"
              )}
            >
              {c.name.toUpperCase()}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center justify-between border-t border-line text-[10px] tracking-[0.08em] text-muted md:border-t-0 md:border-l md:pl-7">
        <button
          type="button"
          onClick={vm.toggleMobileFilter}
          aria-expanded={vm.isMobileFilterOpen}
          className="flex min-h-12 cursor-pointer items-center gap-2 border-r border-line pr-5 text-ink md:hidden"
        >
          <span>FILTERS</span>
          {vm.hasActiveFilters && (
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
          )}
        </button>

        <label className="flex min-h-12 items-center gap-3 pl-4 md:min-h-16 md:pl-0">
          <span>SORT</span>
          <select
            value={vm.activeSort}
            onChange={(e) => vm.setActiveSort(e.target.value as ProductSortOption)}
            aria-label="Sort products"
            className="min-h-11 cursor-pointer border-0 bg-surface px-1 text-xs text-ink focus-visible:outline-none"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Product Name (A-Z)</option>
          </select>
        </label>
      </div>
    </div>
  );
}

export function ShopMobileFilterDrawer({
  vm,
  filterOptions,
}: {
  vm: ShopViewModel;
  filterOptions: CatalogFilterOptions;
}) {
  if (!vm.isMobileFilterOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filter catalog options"
      className="fixed inset-0 z-50 flex md:hidden"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={vm.closeMobileFilter}
        aria-hidden="true"
      />
      <div className="relative ml-auto flex h-full w-[85%] max-w-sm flex-col overflow-y-auto bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <span className="text-[12px] font-bold tracking-[0.12em] text-ink uppercase">
            FILTERS
          </span>
          <button
            type="button"
            onClick={vm.closeMobileFilter}
            aria-label="Close filters"
            className="cursor-pointer p-2 text-sm text-ink"
          >
            ✕
          </button>
        </div>

        <div className="mt-6 flex-1">
          <ShopFilterSidebar
            filterOptions={filterOptions}
            activeCategory={vm.activeCategory}
            onSelectCategory={vm.setActiveCategory}
            activeSize={vm.activeSize}
            onSelectSize={vm.setActiveSize}
            activeColor={vm.activeColor}
            onSelectColor={vm.setActiveColor}
            activePricePreset={vm.activePricePreset}
            onSelectPricePreset={vm.setActivePricePreset}
            hasActiveFilters={vm.hasActiveFilters}
            onClearAll={vm.clearAllFilters}
          />
        </div>

        <div className="mt-8 border-t border-line pt-4">
          <button
            type="button"
            onClick={vm.closeMobileFilter}
            className="w-full cursor-pointer bg-ink py-3 text-[10px] font-bold tracking-[0.14em] text-surface uppercase"
          >
            VIEW {vm.totalCount} {vm.totalCount === 1 ? "RESULT" : "RESULTS"}
          </button>
        </div>
      </div>
    </div>
  );
}
