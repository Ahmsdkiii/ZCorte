"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { queryProductsAction } from "@/actions/product.actions";
import { PRICE_RANGE_PRESETS } from "@/models/domain/productRules";
import {
  ALL_SIZES,
  CatalogFilterOptions,
  Product,
  ProductCatalogResult,
  ProductColorId,
  ProductSize,
  ProductSortOption,
} from "@/models/types/product";
import type { ProductCatalogQueryInput } from "@/validators/product.schema";

interface ExtraPaginationState {
  baseKey: string;
  extraItems: Product[];
  page: number;
  hasMore: boolean;
}

function parseNonNegInt(raw: string | null): number | undefined {
  if (!raw || !/^\d+$/.test(raw.trim())) return undefined;
  return Number(raw.trim());
}

function pickValidSlug(raw: string | null, validSlugs: Array<{ slug: string }>): string {
  const normalized = raw?.trim().toLowerCase() ?? "";
  return validSlugs.some((item) => item.slug === normalized) ? normalized : "all";
}

function parseActiveFilters(
  searchParams: ReturnType<typeof useSearchParams>,
  filterOptions: CatalogFilterOptions
) {
  const sizeParam = searchParams.get("size")?.trim() ?? "";
  const colorParam = searchParams.get("color")?.trim().toLowerCase() ?? "";
  const priceParam = searchParams.get("price")?.trim() ?? "";
  const sortParam = searchParams.get("sort")?.trim() ?? "";
  const rawQ = searchParams.get("q")?.trim() ?? "";

  return {
    activeCollection: pickValidSlug(searchParams.get("collection"), filterOptions.collections),
    activeCategory: pickValidSlug(searchParams.get("category"), filterOptions.categories),
    activeSize: ALL_SIZES.includes(sizeParam as ProductSize)
      ? (sizeParam as ProductSize)
      : ("all" as const),
    activeColor: filterOptions.colors.some((c) => c.id === colorParam)
      ? (colorParam as ProductColorId)
      : ("all" as const),
    activePricePreset: PRICE_RANGE_PRESETS.some((p) => p.id === priceParam) ? priceParam : "all",
    minPrice: parseNonNegInt(searchParams.get("minPrice")),
    maxPrice: parseNonNegInt(searchParams.get("maxPrice")),
    activeSort: (sortParam === "price-asc" || sortParam === "price-desc" || sortParam === "name-asc"
      ? sortParam
      : "featured") as ProductSortOption,
    searchQuery: rawQ.length >= 2 ? rawQ : "",
  };
}

function mergeUniqueProducts(base: Product[], extra: Product[]): Product[] {
  if (extra.length === 0) return base;
  const seen = new Set(base.map((p) => p.id));
  const merged = [...base];
  for (const item of extra) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

function buildLoadMorePayload(
  filters: ReturnType<typeof parseActiveFilters>,
  nextPage: number,
  pageSize: number
): ProductCatalogQueryInput {
  return {
    ...(filters.activeCollection !== "all" ? { collection: filters.activeCollection } : {}),
    ...(filters.activeCategory !== "all" ? { category: filters.activeCategory } : {}),
    ...(filters.activeSize !== "all" ? { size: filters.activeSize } : {}),
    ...(filters.activeColor !== "all" ? { color: filters.activeColor } : {}),
    ...(filters.activePricePreset !== "all"
      ? { price: filters.activePricePreset as ProductCatalogQueryInput["price"] }
      : {}),
    ...(filters.minPrice !== undefined ? { minPrice: filters.minPrice } : {}),
    ...(filters.maxPrice !== undefined ? { maxPrice: filters.maxPrice } : {}),
    ...(filters.searchQuery ? { q: filters.searchQuery } : {}),
    sort: filters.activeSort,
    page: nextPage,
    pageSize,
  };
}

function useShopPagination(
  baseQueryKey: string,
  initialCatalog: ProductCatalogResult,
  filters: ReturnType<typeof parseActiveFilters>
) {
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<ExtraPaginationState | null>(null);

  const activePagination = pagination?.baseKey === baseQueryKey ? pagination : null;
  const products = useMemo(
    () => mergeUniqueProducts(initialCatalog.items, activePagination?.extraItems ?? []),
    [initialCatalog.items, activePagination]
  );
  const currentPage = activePagination?.page ?? initialCatalog.page;
  const hasMore = activePagination?.hasMore ?? initialCatalog.hasMore;

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    const result = await queryProductsAction(
      buildLoadMorePayload(filters, currentPage + 1, initialCatalog.pageSize)
    );
    if (result.ok) {
      setPagination((prev) => ({
        baseKey: baseQueryKey,
        extraItems: [
          ...(prev?.baseKey === baseQueryKey ? prev.extraItems : []),
          ...result.data.items,
        ],
        page: result.data.page,
        hasMore: result.data.hasMore,
      }));
    } else {
      setLoadMoreError(result.message);
    }
    setIsLoadingMore(false);
  }, [baseQueryKey, currentPage, filters, hasMore, initialCatalog.pageSize, isLoadingMore]);

  return {
    products,
    currentPage,
    hasMore,
    isLoadingMore,
    loadMoreError,
    setLoadMoreError,
    loadMore,
  };
}

export function useShopViewModel(
  initialCatalog: ProductCatalogResult,
  filterOptions: CatalogFilterOptions
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const baseQueryKey = searchParams.toString();
  const filters = useMemo(
    () => parseActiveFilters(searchParams, filterOptions),
    [searchParams, filterOptions]
  );
  const paging = useShopPagination(baseQueryKey, initialCatalog, filters);

  const updateUrl = useCallback(
    (updates: Record<string, string | null | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (!value || value === "all" || value === "featured") params.delete(key);
        else params.set(key, value);
      }
      const query = params.toString();
      paging.setLoadMoreError(null);
      startTransition(() =>
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
      );
    },
    [paging, pathname, router, searchParams]
  );

  const clearAllFilters = useCallback(() => {
    paging.setLoadMoreError(null);
    startTransition(() => router.replace(pathname, { scroll: false }));
  }, [paging, pathname, router]);

  const hasActiveFilters =
    filters.activeCollection !== "all" ||
    filters.activeCategory !== "all" ||
    filters.activeSize !== "all" ||
    filters.activeColor !== "all" ||
    filters.activePricePreset !== "all" ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined ||
    Boolean(filters.searchQuery);

  return {
    ...filters,
    hasActiveFilters,
    setActiveCollection: (collection: string) => updateUrl({ collection, page: null }),
    setActiveCategory: (category: string) => updateUrl({ category, page: null }),
    setActiveSize: (size: ProductSize | "all") => updateUrl({ size, page: null }),
    setActiveColor: (color: ProductColorId | "all") => updateUrl({ color, page: null }),
    setActivePricePreset: (price: string) =>
      updateUrl({ price, minPrice: null, maxPrice: null, page: null }),
    setActiveSort: (sort: ProductSortOption) => updateUrl({ sort, page: null }),
    setSearchQuery: (q: string) => updateUrl({ q: q.trim() || null, page: null }),
    clearAllFilters,
    isFilterLoading: isPending,
    isMobileFilterOpen,
    toggleMobileFilter: () => setIsMobileFilterOpen((prev) => !prev),
    closeMobileFilter: () => setIsMobileFilterOpen(false),
    products: paging.products,
    totalCount: initialCatalog.totalCount,
    visibleCount: paging.products.length,
    hasMore: paging.hasMore,
    currentPage: paging.currentPage,
    isLoadingMore: paging.isLoadingMore,
    loadMoreError: paging.loadMoreError,
    loadMore: paging.loadMore,
  };
}

export type ShopViewModel = ReturnType<typeof useShopViewModel>;
