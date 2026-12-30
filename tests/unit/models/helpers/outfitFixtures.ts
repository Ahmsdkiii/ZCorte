import type {
  Product,
  ProductCategory,
  ProductCollection,
  ProductColorFamily,
  ProductColorVariant,
} from "@/models/types/product";

interface ProductFixtureOptions {
  id: string;
  slug: string;
  name: string;
  collection: ProductCollection;
  category: ProductCategory;
  colorId?: string;
  colorName?: string;
  colorFamily?: ProductColorFamily;
  stockM?: number;
  stockL?: number;
  colors?: ProductColorVariant[];
  styleTags?: string[];
  featured?: boolean;
  oneSize?: boolean;
}

function createColor(overrides: ProductFixtureOptions): ProductColorVariant {
  const colorId = overrides.colorId ?? "graphite";
  const colorName = overrides.colorName ?? "Graphite";
  const stock = overrides.stockM ?? 5;
  return {
    id: colorId,
    name: colorName,
    ...(overrides.colorFamily ? { family: overrides.colorFamily } : {}),
    swatch: "#343939",
    images: { front: "/front.webp", back: "/back.webp" },
    stockBySize: overrides.oneSize ? undefined : { M: stock, L: overrides.stockL ?? 0 },
    stockOneSize: overrides.oneSize ? stock : undefined,
  };
}

export function makeProduct(overrides: ProductFixtureOptions): Product {
  return {
    id: overrides.id,
    slug: overrides.slug,
    name: overrides.name,
    collection: overrides.collection,
    category: overrides.category,
    price: 500000,
    featured: overrides.featured ?? false,
    description: "Test product",
    sizes: overrides.oneSize ? [] : ["M", "L"],
    colors: overrides.colors ?? [createColor(overrides)],
    isConcept: false,
    specifications: { concept: "c", materials: "m", fit: "Regular", care: "Wash cold" },
    relatedProductSlugs: [],
    ...(overrides.styleTags ? { styleTags: overrides.styleTags } : {}),
  };
}
