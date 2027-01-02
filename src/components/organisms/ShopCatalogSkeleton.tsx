import React from "react";

const SKELETON_CARD_COUNT = 6;

export function ShopProductGridSkeleton({ count = SKELETON_CARD_COUNT }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading products"
      className="grid grid-cols-2 gap-x-3 gap-y-8 max-[359px]:grid-cols-1 md:grid-cols-3 md:gap-x-6 md:gap-y-[50px]"
    >
      {Array.from({ length: count }, (_, slot) => (
        <div key={`catalog-skeleton-${slot}`} className="min-w-0 animate-pulse">
          <div className="aspect-[4/5] border border-line/70 bg-surface-raised" />
          <div className="mt-3 border-t border-line pt-3.5">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <div className="h-5 w-2/3 bg-surface-raised" />
              <div className="h-4 w-1/4 bg-surface-raised" />
            </div>
            <div className="flex gap-1.5">
              <div className="h-8 w-20 border border-line bg-surface-raised" />
              <div className="h-8 w-16 border border-line bg-surface-raised" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ShopPageSkeleton() {
  return (
    <main id="main" className="w-full flex-1 pb-[55px] md:pb-[110px]">
      <section className="theme-cinematic min-h-[460px] bg-cinematic-bg px-gutter pt-[calc(var(--header-height)+56px)] pb-14 md:pt-[calc(var(--header-height)+90px)] md:pb-20">
        <div className="h-4 w-44 animate-pulse bg-cinematic-raised" />
        <div className="mt-8 h-24 max-w-2xl animate-pulse bg-cinematic-raised" />
      </section>
      <div className="px-gutter pt-8 md:pt-12">
        <div className="h-12 w-full animate-pulse border-y border-line bg-surface-raised md:h-16" />
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-[220px_1fr] md:gap-12 lg:grid-cols-[250px_1fr]">
          <div className="hidden h-96 animate-pulse bg-surface-raised md:block" />
          <ShopProductGridSkeleton />
        </div>
      </div>
    </main>
  );
}
