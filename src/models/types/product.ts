export type ProductCollection = "tactix" | "apextive" | "outdoor";

export type ProductCategory = "tops" | "bottoms" | "outerwear" | "accessories";

export const ALL_CATEGORIES: readonly ProductCategory[] = [
  "tops",
  "bottoms",
  "outerwear",
  "accessories",
];

export type ProductSize = "S" | "M" | "L" | "XL";

export const ALL_SIZES: readonly ProductSize[] = ["S", "M", "L", "XL"];

export type ProductColorId = string;

export type ProductColorFamily = "NEUTRAL" | "EARTH" | "COOL" | "WARM" | "BOLD";

export type ProductSortOption = "featured" | "price-asc" | "price-desc" | "name-asc";

export interface ProductColorVariant {
  id: ProductColorId;
  name: string;
  family?: ProductColorFamily;
  swatch: string;
  images: {
    front: string;
    back: string;
  };
  unavailableSizes?: ProductSize[];
  stockBySize?: Partial<Record<ProductSize, number>>;
  stockOneSize?: number;
  variantIdBySize?: Partial<Record<ProductSize, string>>;
  variantIdOneSize?: string;
}

export interface ProductSpecification {
  concept: string;
  materials: string;
  fit: string;
  care: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  collection: ProductCollection;
  category: ProductCategory;
  price: number;
  featured: boolean;
  description: string;
  colors: ProductColorVariant[];
  sizes: ProductSize[];
  styleTags?: string[];
  contextImages?: string[];
  isConcept: boolean;
  specifications: ProductSpecification;
  relatedProductSlugs: string[];
}

export interface ProductCatalogResult {
  items: Product[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}

export interface CatalogCollectionOption {
  slug: string;
  name: string;
  accentColor: string;
}

export interface CatalogCategoryOption {
  slug: string;
  name: string;
}

export interface CatalogColorOption {
  id: ProductColorId;
  name: string;
  swatch: string;
}

export interface CatalogFilterOptions {
  collections: CatalogCollectionOption[];
  categories: CatalogCategoryOption[];
  sizes: ProductSize[];
  colors: CatalogColorOption[];
  minPrice: number | null;
  maxPrice: number | null;
}

export type DbProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type DbProductFit = "SLIM" | "REGULAR" | "RELAXED";
export type DbProductImageView = "FRONT" | "BACK" | "CONTEXT";

export interface DbProductImageRecord {
  url: string;
  view: DbProductImageView;
  sortOrder: number;
}

export interface DbProductVariantRecord {
  id: string;
  size: string | null;
  stock: number;
}

export interface DbProductColorRecord {
  id: string;
  name: string;
  swatchHex: string;
  family?: ProductColorFamily;
  images: DbProductImageRecord[];
  variants: DbProductVariantRecord[];
}

export interface DbProductRelationRecord {
  sortOrder: number;
  targetProduct: { slug: string; status: DbProductStatus };
}

export interface DbProductRecord {
  id: string;
  slug: string;
  name: string;
  price: number;
  description: string;
  featured: boolean;
  fit: DbProductFit;
  material: string;
  specifications: unknown;
  styleTags?: unknown;
  collection: { slug: string };
  category: { slug: string };
  colors: DbProductColorRecord[];
  relationsFrom?: DbProductRelationRecord[];
}
