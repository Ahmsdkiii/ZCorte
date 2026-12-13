import {
  ALL_CATEGORIES,
  ALL_SIZES,
  Product,
  ProductCategory,
  ProductCollection,
  ProductColorId,
  ProductColorVariant,
  ProductSize,
  ProductSortOption,
} from "../types/product";

export type { ProductSortOption };

export const COLLECTION_LABELS: Record<ProductCollection, string> = {
  tactix: "TACTIX — Utility & Readiness",
  apextive: "APEXTIVE — Movement & Training",
  outdoor: "OUTDOOR — Terrain & Resilience",
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  tops: "Tops & T-Shirts",
  bottoms: "Bottoms & Shorts",
  outerwear: "Outerwear & Jackets",
  accessories: "Bags & Accessories",
};

export interface PriceRangePreset {
  id: string;
  label: string;
  minPrice: number;
  maxPrice: number;
}

export const PRICE_RANGE_PRESETS: readonly PriceRangePreset[] = [
  { id: "under-500k", label: "< IDR 500K", minPrice: 0, maxPrice: 500000 },
  { id: "500k-1m", label: "IDR 500K – 1M", minPrice: 500000, maxPrice: 1000000 },
  { id: "1m-1.5m", label: "IDR 1M – 1.5M", minPrice: 1000000, maxPrice: 1500000 },
  { id: "above-1.5m", label: "> IDR 1.5M", minPrice: 1500000, maxPrice: Infinity },
];

export interface ProductFilterCriteria {
  collection?: ProductCollection | "all";
  category?: ProductCategory | "all";
  size?: ProductSize | "all";
  color?: ProductColorId | "all";
  pricePreset?: string | "all";
  minPrice?: number;
  maxPrice?: number;
  searchQuery?: string;
  sort?: ProductSortOption;
}

const PRODUCT_COMPARATORS: Record<ProductSortOption, (a: Product, b: Product) => number> = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  "name-asc": (a, b) => a.name.localeCompare(b.name),
  featured: (a, b) => (a.featured === b.featured ? 0 : a.featured ? -1 : 1),
};

function resolvePriceBounds(criteria: ProductFilterCriteria): { min: number; max: number } {
  const { pricePreset = "all", minPrice, maxPrice } = criteria;
  const preset =
    pricePreset !== "all" ? PRICE_RANGE_PRESETS.find((p) => p.id === pricePreset) : undefined;

  const min =
    typeof minPrice === "number" && !Number.isNaN(minPrice) ? minPrice : (preset?.minPrice ?? 0);
  const max =
    typeof maxPrice === "number" && !Number.isNaN(maxPrice)
      ? maxPrice
      : (preset?.maxPrice ?? Infinity);

  return { min, max };
}

function matchesSearchQuery(product: Product, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  return (
    product.name.toLowerCase().includes(normalizedQuery) ||
    product.description.toLowerCase().includes(normalizedQuery)
  );
}

function matchesProductCriteria(
  product: Product,
  criteria: ProductFilterCriteria,
  bounds: { min: number; max: number },
  normalizedQuery: string
): boolean {
  const { collection = "all", category = "all", size = "all", color = "all" } = criteria;
  if (collection !== "all" && product.collection !== collection) return false;
  if (category !== "all" && product.category !== category) return false;
  if (size !== "all" && !product.sizes.includes(size)) return false;
  if (color !== "all" && !product.colors.some((c) => c.id === color)) return false;
  if (product.price < bounds.min || product.price > bounds.max) return false;
  return matchesSearchQuery(product, normalizedQuery);
}

export function filterAndSortProducts(
  products: Product[],
  criteria: ProductFilterCriteria
): Product[] {
  const normalizedQuery = (criteria.searchQuery ?? "").trim().toLowerCase();
  const bounds = resolvePriceBounds(criteria);
  const comparator = PRODUCT_COMPARATORS[criteria.sort ?? "featured"];

  return products
    .filter((product) => matchesProductCriteria(product, criteria, bounds, normalizedQuery))
    .toSorted(comparator);
}

export function getProductColor(product: Product, colorId?: ProductColorId): ProductColorVariant {
  const firstColor = product.colors[0];
  if (!firstColor) {
    throw new Error(`Product "${product.slug}" must have at least one color variant.`);
  }
  if (!colorId) {
    return firstColor;
  }
  const match = product.colors.find((c) => c.id === colorId);
  return match ?? firstColor;
}

export function getAvailableSizes(product: Product, colorId?: ProductColorId): ProductSize[] {
  if (product.sizes.length === 0) {
    return [];
  }
  const color = getProductColor(product, colorId);
  const unavailable = new Set(color.unavailableSizes ?? []);
  return product.sizes.filter((s) => !unavailable.has(s));
}

export function isOneSize(product: Product): boolean {
  return product.sizes.length === 0;
}

export function getGalleryImages(product: Product, colorId?: ProductColorId): string[] {
  const color = getProductColor(product, colorId);
  const colorImages = [color.images.front, color.images.back];
  const context = product.contextImages ?? [];
  return [...colorImages, ...context];
}

export function getProductStock(
  product: Product,
  colorId?: ProductColorId,
  size?: ProductSize | null
): number {
  const color = getProductColor(product, colorId);
  if (isOneSize(product) || size === null || size === undefined) {
    if (color.stockOneSize !== undefined) {
      return color.stockOneSize;
    }
    if (color.stockBySize) {
      return Object.values(color.stockBySize).reduce((acc, curr) => acc + (curr ?? 0), 0);
    }
    return 10;
  }
  return color.stockBySize?.[size] ?? 0;
}

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export function getStockStatus(stock: number): StockStatus {
  if (stock <= 0) return "out_of_stock";
  if (stock <= 3) return "low_stock";
  return "in_stock";
}

export function getSelectedVariantId(
  product: Product,
  colorId?: ProductColorId,
  size?: ProductSize | null
): string | null {
  const color = getProductColor(product, colorId);
  if (isOneSize(product) || size === null || size === undefined) {
    return color.variantIdOneSize ?? null;
  }
  return color.variantIdBySize?.[size] ?? null;
}

export function buildCartItemId(
  productId: string,
  colorId: ProductColorId,
  size: ProductSize | null
): string {
  return `${productId}:${colorId}:${size ?? "onesize"}`;
}
