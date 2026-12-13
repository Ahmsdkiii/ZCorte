"use client";

import React from "react";
import { CatalogFilterOptions, ProductCatalogResult } from "@/models/types/product";
import { ShopViewModel, useShopViewModel } from "@/hooks/useShopViewModel";
import { ProductGridClient } from "@/components/organisms/ProductGridClient";
import { ShopFilterSidebar } from "@/components/organisms/ShopFilterSidebar";
import {
  ShopControlsBar,
  ShopMobileFilterDrawer,
} from "@/components/organisms/ShopBrowserControls";
import { ShopProductGridSkeleton } from "@/components/organisms/ShopCatalogSkeleton";

interface ShopBrowserProps {
  initialCatalog: ProductCatalogResult;
  filterOptions: CatalogFilterOptions;
}

function ShopEmptyState({ onClearAll }: { onClearAll: () => void }) {
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center border border-dashed border-line p-8 text-center">
      <p className="text-[14px] font-medium text-ink">NO PRODUCTS FOUND</p>
      <p className="mt-2 max-w-sm text-[12px] leading-relaxed text-muted">
        No items match your active filter criteria. Try resetting one or more filters to explore the
        ZCorté collection.
      </p>
      <button
        type="button"
        onClick={onClearAll}
        className="mt-6 cursor-pointer border border-ink bg-ink px-6 py-3 text-[10px] font-bold tracking-[0.14em] text-surface uppercase transition-colors hover:bg-surface hover:text-ink"
      >
        CLEAR FILTERS
      </button>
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
            className="cursor-pointer py-1 text-[10px] tracking-[0.08em] text-ink underline underline-offset-4 hover:text-muted"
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
                className="cursor-pointer border border-line bg-surface px-8 py-3.5 text-[10px] font-bold tracking-[0.14em] text-ink uppercase transition-colors hover:border-ink hover:bg-surface-raised disabled:opacity-60"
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
