import { describe, expect, it } from "vitest";
import { buildSmartOutfit } from "@/models/domain/outfitRules";
import type { Product, ProductCategory, ProductCollection } from "@/models/types/product";

function makeProduct(overrides: {
  id: string;
  slug: string;
  name: string;
  collection: ProductCollection;
  category: ProductCategory;
  colorId?: string;
  colorName?: string;
  stockM?: number;
  featured?: boolean;
  oneSize?: boolean;
}): Product {
  const colorId = overrides.colorId ?? "graphite";
  const colorName = overrides.colorName ?? "Graphite";
  const stock = overrides.stockM ?? 5;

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
    colors: [
      {
        id: colorId,
        name: colorName,
        swatch: "#343939",
        images: { front: "/front.webp", back: "/back.webp" },
        stockBySize: overrides.oneSize ? undefined : { M: stock, L: 0 },
        stockOneSize: overrides.oneSize ? stock : undefined,
      },
    ],
    isConcept: false,
    specifications: { concept: "c", materials: "m", fit: "Regular", care: "Wash cold" },
    relatedProductSlugs: [],
  };
}

describe("outfitRules (FR-033)", () => {
  const baseTop = makeProduct({
    id: "p-top",
    slug: "movement-tee",
    name: "Movement Tee",
    collection: "tactix",
    category: "tops",
    colorId: "graphite",
  });

  const outerSameCol = makeProduct({
    id: "p-outer-1",
    slug: "utility-overshirt",
    name: "Utility Overshirt",
    collection: "tactix",
    category: "outerwear",
    colorId: "olive",
    colorName: "Olive",
  });

  const outerOtherCol = makeProduct({
    id: "p-outer-2",
    slug: "trail-shell",
    name: "Trail Shell",
    collection: "outdoor",
    category: "outerwear",
    colorId: "graphite",
  });

  const bottomsInStock = makeProduct({
    id: "p-bot-1",
    slug: "training-shorts",
    name: "Training Shorts",
    collection: "apextive",
    category: "bottoms",
    colorId: "graphite",
  });

  const bagOutOfStock = makeProduct({
    id: "p-bag-0",
    slug: "soldout-sling",
    name: "Soldout Sling",
    collection: "tactix",
    category: "accessories",
    stockM: 0,
    oneSize: true,
  });

  const bagInStock = makeProduct({
    id: "p-bag-1",
    slug: "transit-sling",
    name: "Transit Sling",
    collection: "tactix",
    category: "accessories",
    stockM: 3,
    oneSize: true,
  });

  it("picks best in-stock candidate per complementary slot and excludes out-of-stock", () => {
    const catalog = [
      baseTop,
      outerOtherCol,
      outerSameCol,
      bottomsInStock,
      bagOutOfStock,
      bagInStock,
    ];
    const result = buildSmartOutfit(baseTop, catalog);

    expect(result).toHaveLength(3);
    expect(result.map((r) => r.slot)).toEqual(["outerwear", "bottoms", "accessories"]);
    expect(result[0]?.product.slug).toBe("utility-overshirt");
    expect(result[0]?.reason).toContain("TACTIX");
    expect(result[1]?.product.slug).toBe("training-shorts");
    expect(result[1]?.reason).toContain("Graphite");
    expect(result[2]?.product.slug).toBe("transit-sling");
    expect(result[2]?.defaultSize).toBeNull();
  });

  it("produces deterministic output regardless of catalog ordering", () => {
    const catalogA = [baseTop, outerOtherCol, outerSameCol, bottomsInStock, bagInStock];
    const catalogB = [...catalogA].reverse();

    const resA = buildSmartOutfit(baseTop, catalogA).map((r) => r.product.slug);
    const resB = buildSmartOutfit(baseTop, catalogB).map((r) => r.product.slug);

    expect(resA).toEqual(resB);
  });

  it("returns empty array when no complementary in-stock candidates exist", () => {
    const result = buildSmartOutfit(baseTop, [baseTop, bagOutOfStock]);
    expect(result).toEqual([]);
  });
});

