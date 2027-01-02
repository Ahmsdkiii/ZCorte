"use client";

import { useMemo, useState, useTransition } from "react";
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

function pickValidSize(raw: string | null): ProductSize | "all" {
  const normalized = raw?.trim() ?? "";
  return ALL_SIZES.includes(normalized as ProductSize) ? (normalized as ProductSize) : "all";
}

function pickValidColor(
  raw: string | null,
  colors: CatalogFilterOptions["colors"]
): ProductColorId | "all" {
  const normalized = raw?.trim().toLowerCase() ?? "";
  return colors.some((color) => color.id === normalized) ? (normalized as ProductColorId) : "all";
}

function pickValidSort(raw: string | null): ProductSortOption {
  const normalized = raw?.trim() ?? "";
  const validSorts: ProductSortOption[] = ["price-asc", "price-desc", "name-asc"];
  return validSorts.includes(normalized as ProductSortOption)
    ? (normalized as ProductSortOption)
    : "featured";
}

function parseActiveFilters(
  searchParams: ReturnType<typeof useSearchParams>,
  filterOptions: CatalogFilterOptions
) {
  const priceParam = searchParams.get("price")?.trim() ?? "";
  const rawQ = searchParams.get("q")?.trim() ?? "";

  return {
    activeCollection: pickValidSlug(searchParams.get("collection"), filterOptions.collections),
    activeCategory: pickValidSlug(searchParams.get("category"), filterOptions.categories),
    activeSize: pickValidSize(searchParams.get("size")),
    activeColor: pickValidColor(searchParams.get("color"), filterOptions.colors),
    activePricePreset: PRICE_RANGE_PRESETS.some((p) => p.id === priceParam) ? priceParam : "all",
    minPrice: parseNonNegInt(searchParams.get("minPrice")),
    maxPrice: parseNonNegInt(searchParams.get("maxPrice")),
    activeSort: pickValidSort(searchParams.get("sort")),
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
  const [pagingState, setPagingState] = useState<{
    isLoadingMore: boolean;
    loadMoreError: string | null;
    pagination: ExtraPaginationState | null;
  }>({
    isLoadingMore: false,
    loadMoreError: null,
    pagination: null,
  });

  const activePagination =
    pagingState.pagination?.baseKey === baseQueryKey ? pagingState.pagination : null;
  const products = mergeUniqueProducts(initialCatalog.items, activePagination?.extraItems ?? []);
  const currentPage = activePagination?.page ?? initialCatalog.page;
  const hasMore = activePagination?.hasMore ?? initialCatalog.hasMore;

  const loadMore = async () => {
    if (pagingState.isLoadingMore || !hasMore) return;
    setPagingState((prev) => ({ ...prev, isLoadingMore: true, loadMoreError: null }));
    const result = await queryProductsAction(
      buildLoadMorePayload(filters, currentPage + 1, initialCatalog.pageSize)
    );
    if (result.ok) {
      setPagingState((prev) => ({
        isLoadingMore: false,
        loadMoreError: null,
        pagination: {
          baseKey: baseQueryKey,
          extraItems: [
            ...(prev.pagination?.baseKey === baseQueryKey ? prev.pagination.extraItems : []),
            ...result.data.items,
          ],
          page: result.data.page,
          hasMore: result.data.hasMore,
        },
      }));
    } else {
      setPagingState((prev) => ({
        ...prev,
        isLoadingMore: false,
        loadMoreError: result.message,
      }));
    }
  };

  return {
    products,
    currentPage,
    hasMore,
    isLoadingMore: pagingState.isLoadingMore,
    loadMoreError: pagingState.loadMoreError,
    setLoadMoreError: (loadMoreError: string | null) =>
      setPagingState((prev) => ({ ...prev, loadMoreError })),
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

  function updateUrl(updates: Record<string, string | null | undefined>) {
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
  }

  function clearAllFilters() {
    paging.setLoadMoreError(null);
    startTransition(() => router.replace(pathname, { scroll: false }));
  }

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
