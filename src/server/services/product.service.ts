import "server-only";

import { PRICE_RANGE_PRESETS } from "@/models/domain/productRules";
import { mapDbProductToDomain, normalizeColorId } from "@/models/mappers/product.mapper";
import type { CollectionMeta } from "@/models/types/collection";
import {
  ALL_SIZES,
  type CatalogColorOption,
  type CatalogFilterOptions,
  type Product,
  type ProductCatalogResult,
  type ProductCollection,
  type ProductSize,
} from "@/models/types/product";
import type { ProductSearchResultDTO } from "@/models/types/search";
import { AppError } from "@/server/lib/errors";
import {
  productRepository,
  type FindCatalogProductsParams,
} from "@/server/repositories/product.repository";
import type { ProductCatalogQueryInput } from "@/validators/product.schema";

const MAX_FEATURED_PRODUCTS = 6;
const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48;
const SEARCH_CANDIDATE_LIMIT = 24;
const MAX_SEARCH_RESULTS = 6;

type SearchCandidateRow = Awaited<
  ReturnType<typeof productRepository.searchActiveProducts>
>[number];

function normalizeFilterValue(value?: string): string | undefined {
  const trimmed = value?.trim();
  return !trimmed || trimmed === "all" ? undefined : trimmed;
}

function resolvePriceRange(input: ProductCatalogQueryInput): {
  minPrice?: number;
  maxPrice?: number;
} {
  if (input.minPrice !== undefined || input.maxPrice !== undefined) {
    if (
      input.minPrice !== undefined &&
      input.maxPrice !== undefined &&
      input.minPrice > input.maxPrice
    ) {
      throw new AppError("VALIDATION_ERROR", "minPrice must be less than or equal to maxPrice.", {
        fieldErrors: { minPrice: ["minPrice must be less than or equal to maxPrice."] },
      });
    }
    return { minPrice: input.minPrice, maxPrice: input.maxPrice };
  }
  if (input.price && input.price !== "all") {
    const preset = PRICE_RANGE_PRESETS.find((item) => item.id === input.price);
    if (preset) {
      return {
        minPrice: preset.minPrice,
        maxPrice: Number.isFinite(preset.maxPrice) ? preset.maxPrice : undefined,
      };
    }
  }
  return {};
}

function buildRepoCatalogParams(input: ProductCatalogQueryInput): FindCatalogProductsParams {
  const { minPrice, maxPrice } = resolvePriceRange(input);
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, input.pageSize ?? DEFAULT_PAGE_SIZE));
  return {
    collectionSlug: normalizeFilterValue(input.collection),
    categorySlug: normalizeFilterValue(input.category),
    size: normalizeFilterValue(input.size),
    color: normalizeFilterValue(input.color),
    minPrice,
    maxPrice,
    searchQuery: input.q?.trim() || undefined,
    sort: input.sort ?? "featured",
    page,
    pageSize,
  };
}

function scoreSearchCandidate(row: SearchCandidateRow, qLower: string): number {
  const nameLower = row.name.toLowerCase();
  if (nameLower.startsWith(qLower)) return 0;
  if (nameLower.includes(qLower)) return 1;
  if (row.category.name.toLowerCase().includes(qLower)) return 2;
  if (row.collection.name.toLowerCase().includes(qLower)) return 3;
  return 4;
}

function mapSearchRowToDto(row: SearchCandidateRow): ProductSearchResultDTO {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    price: row.price,
    collectionName: row.collection.name,
    categoryName: row.category.name,
    image: row.colors[0]?.images[0]?.url ?? null,
  };
}

function deduplicateColorOptions(
  rows: Array<{ name: string; swatchHex: string }>
): CatalogColorOption[] {
  const map = new Map<string, CatalogColorOption>();
  for (const row of rows) {
    const id = normalizeColorId(row.name, row.name.toLowerCase());
    if (!map.has(id)) {
      map.set(id, { id, name: row.name, swatch: row.swatchHex });
    }
  }
  return [...map.values()];
}

export const productService = {
  async queryCatalogProducts(
    query: Partial<ProductCatalogQueryInput> = {}
  ): Promise<ProductCatalogResult> {
    const repoParams = buildRepoCatalogParams({
      sort: "featured",
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
      ...query,
    });
    const { items, totalCount } = await productRepository.findCatalogProducts(repoParams);
    const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / repoParams.pageSize);
    return {
      items: items.map(mapDbProductToDomain),
      totalCount,
      page: repoParams.page,
      pageSize: repoParams.pageSize,
      totalPages,
      hasMore: repoParams.page * repoParams.pageSize < totalCount,
    };
  },

  async getFeaturedProducts(limit = MAX_FEATURED_PRODUCTS): Promise<Product[]> {
    const cappedLimit = Math.min(Math.max(1, limit), MAX_FEATURED_PRODUCTS);
    const records = await productRepository.findFeaturedProducts(cappedLimit);
    return records.map(mapDbProductToDomain);
  },

  async getProductBySlug(slug: string): Promise<Product> {
    const normalizedSlug = slug.trim().toLowerCase();
    if (!normalizedSlug) {
      throw new AppError("NOT_FOUND", "Product not found.");
    }
    const record = await productRepository.findPublishedBySlug(normalizedSlug);
    if (!record) {
      throw new AppError("NOT_FOUND", "Product not found.");
    }
    return mapDbProductToDomain(record);
  },

  async getRelatedProducts(productOrSlug: Product | string): Promise<Product[]> {
    const targetSlugs =
      typeof productOrSlug === "string"
        ? (await productService.getProductBySlug(productOrSlug)).relatedProductSlugs
        : productOrSlug.relatedProductSlugs;

    if (targetSlugs.length === 0) return [];
    const records = await productRepository.findPublishedBySlugs(targetSlugs);
    const bySlug = new Map(records.map((record) => [record.slug, mapDbProductToDomain(record)]));
    return targetSlugs
      .map((slug) => bySlug.get(slug))
      .filter((item): item is Product => item !== undefined);
  },

  async getActiveProductSlugs(): Promise<Array<{ slug: string; updatedAt: Date }>> {
    return productRepository.findActiveSlugs();
  },

  async searchProducts(query: string): Promise<ProductSearchResultDTO[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];
    const candidates = await productRepository.searchActiveProducts(
      trimmed,
      SEARCH_CANDIDATE_LIMIT
    );
    const qLower = trimmed.toLowerCase();
    return [...candidates]
      .sort((a, b) => scoreSearchCandidate(a, qLower) - scoreSearchCandidate(b, qLower))
      .slice(0, MAX_SEARCH_RESULTS)
      .map(mapSearchRowToDto);
  },

  async getCatalogFilterOptions(): Promise<CatalogFilterOptions> {
    const raw = await productRepository.findCatalogFilterOptions();
    const sizeSet = new Set(raw.sizes);
    const sizes = ALL_SIZES.filter((size): size is ProductSize => sizeSet.has(size));
    return {
      collections: raw.collections,
      categories: raw.categories,
      sizes,
      colors: deduplicateColorOptions(raw.colors),
      minPrice: raw.minPrice,
      maxPrice: raw.maxPrice,
    };
  },

  async getCollectionBySlug(slug: ProductCollection): Promise<CollectionMeta | null> {
    const row = await productRepository.findActiveCollectionBySlug(slug);
    if (!row) return null;
    const keywords = Array.isArray(row.keywords)
      ? row.keywords.filter((item): item is string => typeof item === "string")
      : [];
    return {
      id: slug,
      name: row.name,
      tagline: row.tagline,
      focus: row.focus,
      description: row.description,
      accentColor: row.accentColor,
      heroImage: row.heroImage,
      keywords,
    };
  },
};
