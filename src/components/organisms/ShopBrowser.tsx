"use client";

import React from "react";
import {
  CatalogCollectionOption,
  CatalogFilterOptions,
  ProductCatalogResult,
  ProductSortOption,
} from "@/models/types/product";
import { ShopViewModel, useShopViewModel } from "@/hooks/useShopViewModel";
import { ProductGridClient } from "@/components/organisms/ProductGridClient";
import { ShopFilterSidebar } from "@/components/organisms/ShopFilterSidebar";
import { ShopProductGridSkeleton } from "@/components/organisms/ShopCatalogSkeleton";
import { cn } from "@/lib/utils";

interface ShopBrowserProps {
  initialCatalog: ProductCatalogResult;
  filterOptions: CatalogFilterOptions;
}

function ShopControlsBar({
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
        className="flex w-full overflow-x-auto no-scrollbar justify-between gap-4 md:justify-start md:gap-8"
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
                "relative min-h-12 py-2 whitespace-nowrap text-[10px] tracking-[0.1em] transition-colors md:min-h-16 md:text-[11px] cursor-pointer",
                isActive
                  ? "text-ink font-semibold after:absolute after:inset-x-0 after:bottom-[-1px] after:h-0.5 after:bg-[var(--accent)]"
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
          className="flex min-h-12 items-center gap-2 border-r border-line pr-5 text-ink md:hidden cursor-pointer"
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
            className="min-h-11 border-0 bg-surface px-1 text-xs text-ink cursor-pointer focus-visible:outline-none"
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

function ShopEmptyState({ onClearAll }: { onClearAll: () => void }) {
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center border border-dashed border-line p-8 text-center">
      <p className="text-[14px] font-medium text-ink">NO PRODUCTS FOUND</p>
      <p className="mt-2 max-w-sm text-[12px] text-muted leading-relaxed">
        No items match your active filter criteria. Try resetting one or more filters to explore the
        ZCorté collection.
      </p>
      <button
        type="button"
        onClick={onClearAll}
        className="mt-6 border border-ink bg-ink px-6 py-3 text-[10px] font-bold tracking-[0.14em] text-surface uppercase transition-colors hover:bg-surface hover:text-ink cursor-pointer"
      >
        CLEAR FILTERS
      </button>
    </div>
  );
}

function ShopMobileFilterDrawer({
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
      <div className="relative ml-auto flex h-full w-[85%] max-w-sm flex-col bg-surface p-6 shadow-2xl overflow-y-auto">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <span className="text-[12px] font-bold tracking-[0.12em] text-ink uppercase">
            FILTERS
          </span>
          <button
            type="button"
            onClick={vm.closeMobileFilter}
            aria-label="Close filters"
            className="p-2 text-ink text-sm cursor-pointer"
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
            className="w-full bg-ink py-3 text-[10px] font-bold tracking-[0.14em] text-surface uppercase cursor-pointer"
          >
            VIEW {vm.totalCount} {vm.totalCount === 1 ? "RESULT" : "RESULTS"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ShopCatalogGridArea({ vm }: { vm: ShopViewModel }) {
  return (
    <div className="flex flex-col">
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-6 text-[10px] tracking-[0.1em] text-muted"
        aria-live="polite"
      >
        <span>
          {vm.searchQuery ? `SEARCH "${vm.searchQuery.toUpperCase()}" · ` : ""}
          SHOWING {vm.visibleCount} OF {vm.totalCount}{" "}
          {vm.totalCount === 1 ? "PRODUCT" : "PRODUCTS"}
        </span>
        {vm.hasActiveFilters && (
          <button
            type="button"
            onClick={vm.clearAllFilters}
            className="py-1 text-[10px] tracking-[0.08em] text-ink underline underline-offset-4 hover:text-muted cursor-pointer"
          >
            CLEAR ALL FILTERS
          </button>
        )}
      </div>

      {vm.isFilterLoading ? (
        <ShopProductGridSkeleton count={Math.max(3, vm.visibleCount || 6)} />
      ) : vm.products.length === 0 ? (
        <ShopEmptyState onClearAll={vm.clearAllFilters} />
      ) : (
        <>
          <ProductGridClient products={vm.products} fourColsOnWide={false} />
          {vm.loadMoreError && (
            <p role="alert" className="mt-6 text-center text-xs text-red-700">
              {vm.loadMoreError}
            </p>
          )}
          {vm.hasMore && (
            <div className="mt-12 flex justify-center border-t border-line pt-8">
              <button
                type="button"
                disabled={vm.isLoadingMore}
                onClick={vm.loadMore}
                className="border border-line bg-surface px-8 py-3.5 text-[10px] font-bold tracking-[0.14em] text-ink uppercase transition-colors hover:border-ink hover:bg-surface-raised disabled:opacity-60 cursor-pointer"
              >
                {vm.isLoadingMore
                  ? "LOADING..."
                  : `LOAD MORE (${vm.totalCount - vm.visibleCount} REMAINING)`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function ShopBrowser({ initialCatalog, filterOptions }: ShopBrowserProps) {
  const vm = useShopViewModel(initialCatalog, filterOptions);

  return (
    <div
      className="w-full"
      {...(vm.activeCollection !== "all" ? { "data-collection": vm.activeCollection } : {})}
    >
      <ShopControlsBar collections={filterOptions.collections} vm={vm} />

      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-[220px_1fr] md:gap-12 lg:grid-cols-[250px_1fr]">
        <div className="hidden md:block">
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

        <ShopCatalogGridArea vm={vm} />
      </div>

      <ShopMobileFilterDrawer vm={vm} filterOptions={filterOptions} />
    </div>
  );
}
