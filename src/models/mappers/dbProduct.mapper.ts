import {
  ALL_CATEGORIES,
  ALL_SIZES,
  DbProductColorRecord,
  DbProductFit,
  DbProductImageRecord,
  DbProductRecord,
  DbProductRelationRecord,
  Product,
  ProductCategory,
  ProductCollection,
  ProductColorVariant,
  ProductSize,
  ProductSpecification,
} from "../types/product";

const VALID_COLLECTIONS: readonly ProductCollection[] = ["tactix", "apextive", "outdoor"];
const FIT_LABELS: Record<DbProductFit, string> = {
  SLIM: "Slim fit",
  REGULAR: "Regular fit",
  RELAXED: "Relaxed fit",
};

function isInList<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

export function normalizeColorId(name: string, fallbackId = ""): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  return slug || fallbackId;
}

function extractProductSizes(colors: DbProductColorRecord[]): ProductSize[] {
  const present = new Set<ProductSize>();
  for (const color of colors) {
    for (const variant of color.variants) {
      if (variant.size !== null && isInList(ALL_SIZES, variant.size)) {
        present.add(variant.size);
      }
    }
  }
  return ALL_SIZES.filter((size) => present.has(size));
}

function pickColorImages(images: DbProductImageRecord[]): { front: string; back: string } {
  const sorted = [...images].sort((a, b) => a.sortOrder - b.sortOrder);
  const front =
    sorted.find((img) => img.view === "FRONT")?.url ??
    sorted.find((img) => img.view !== "CONTEXT")?.url ??
    "";
  const back = sorted.find((img) => img.view === "BACK")?.url ?? front;
  return { front, back };
}

function mapSizedColorVariants(
  variants: DbProductColorRecord["variants"],
  productSizes: ProductSize[]
) {
  const stockBySize: Partial<Record<ProductSize, number>> = {};
  const variantIdBySize: Partial<Record<ProductSize, string>> = {};
  for (const variant of variants) {
    if (variant.size !== null && isInList(ALL_SIZES, variant.size)) {
      stockBySize[variant.size] = variant.stock;
      variantIdBySize[variant.size] = variant.id;
    }
  }
  const unavailableSizes = productSizes.filter((size) => stockBySize[size] === undefined);
  return { stockBySize, variantIdBySize, unavailableSizes };
}

function mapDbColorToVariant(
  color: DbProductColorRecord,
  productSizes: ProductSize[]
): ProductColorVariant {
  const images = pickColorImages(color.images);
  const id = normalizeColorId(color.name, color.id);
  if (productSizes.length === 0) {
    const oneSizeVariant = color.variants.find((v) => v.size === null) ?? color.variants[0];
    return {
      id,
      name: color.name,
      ...(color.family ? { family: color.family } : {}),
      swatch: color.swatchHex,
      images,
      stockOneSize: oneSizeVariant?.stock ?? 0,
      ...(oneSizeVariant ? { variantIdOneSize: oneSizeVariant.id } : {}),
    };
  }
  const { stockBySize, variantIdBySize, unavailableSizes } = mapSizedColorVariants(
    color.variants,
    productSizes
  );
  return {
    id,
    name: color.name,
    ...(color.family ? { family: color.family } : {}),
    swatch: color.swatchHex,
    images,
    ...(unavailableSizes.length > 0 ? { unavailableSizes } : {}),
    stockBySize,
    variantIdBySize,
  };
}

function extractContextImages(colors: DbProductColorRecord[]): string[] {
  const contextRows = colors
    .flatMap((color) => color.images)
    .filter((img) => img.view === "CONTEXT")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return [...new Set(contextRows.map((img) => img.url))];
}

function readSpecField(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value.trim() : "";
}

function mapDbSpecifications(
  rawSpecs: unknown,
  material: string,
  fit: DbProductFit
): ProductSpecification {
  const record =
    typeof rawSpecs === "object" && rawSpecs !== null && !Array.isArray(rawSpecs)
      ? (rawSpecs as Record<string, unknown>)
      : {};
  const trimmedMaterial = material.trim();
  return {
    concept: readSpecField(record, "concept"),
    materials: trimmedMaterial || readSpecField(record, "materials"),
    fit: readSpecField(record, "fit") || FIT_LABELS[fit],
    care: readSpecField(record, "care"),
  };
}

function extractRelatedSlugs(relations?: DbProductRelationRecord[]): string[] {
  if (!relations) return [];
  return [...relations]
    .filter((rel) => rel.targetProduct.status === "ACTIVE")
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((rel) => rel.targetProduct.slug);
}

function readStyleTags(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === "string");
}

export function mapDbProductToDomain(record: DbProductRecord): Product {
  const sizes = extractProductSizes(record.colors);
  const styleTags = readStyleTags(record.styleTags);
  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    collection: isInList(VALID_COLLECTIONS, record.collection.slug)
      ? record.collection.slug
      : "tactix",
    category: isInList(ALL_CATEGORIES, record.category.slug) ? record.category.slug : "outerwear",
    price: record.price,
    featured: record.featured,
    description: record.description,
    sizes,
    ...(styleTags ? { styleTags } : {}),
    colors: record.colors.map((color) => mapDbColorToVariant(color, sizes)),
    contextImages: extractContextImages(record.colors),
    isConcept: false,
    specifications: mapDbSpecifications(record.specifications, record.material, record.fit),
    relatedProductSlugs: extractRelatedSlugs(record.relationsFrom),
  };
}
