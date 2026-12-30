import { describe, expect, it } from "vitest";
import { buildSmartOutfit, findFirstInStockVariant } from "@/models/domain/outfitRules";
import { makeProduct } from "./helpers/outfitFixtures";

describe("outfitRules (FR-033)", () => {
  const baseTop = makeProduct({
    id: "p-top",
    slug: "movement-tee",
    name: "Movement Tee",
    collection: "tactix",
    category: "tops",
    colorFamily: "NEUTRAL",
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

  it("returns null when all sized variants have zero stock", () => {
    const soldOut = makeProduct({
      id: "p-sold-out",
      slug: "sold-out",
      name: "Sold Out",
      collection: "outdoor",
      category: "outerwear",
      stockM: 0,
      stockL: 0,
    });

    expect(findFirstInStockVariant(soldOut)).toBeNull();
  });

  it("skips the first size when its stock is zero", () => {
    const product = makeProduct({
      id: "p-l-only",
      slug: "l-only",
      name: "L Only",
      collection: "outdoor",
      category: "outerwear",
      stockM: 0,
      stockL: 2,
    });

    expect(findFirstInStockVariant(product)).toEqual({ colorId: "graphite", size: "L" });
  });
});
