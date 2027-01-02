import { describe, expect, it } from "vitest";
import {
  calculateBagSummary,
  MAX_BAG_ITEM_QUANTITY,
  updateBagItemQuantity,
  upsertBagItem,
} from "@/models/domain/cartRules";
import type { Product } from "@/models/types/product";

function makeProduct(stockM: number, price = 450_000): Product {
  return {
    id: "prod-1",
    slug: "ridge-shell",
    name: "Ridge Shell",
    collection: "tactix",
    category: "outerwear",
    price,
    sizes: ["M", "L"],
    colors: [
      {
        id: "graphite",
        name: "Graphite",
        swatch: "#222222",
        images: { front: "/images/a.webp", back: "/images/b.webp" },
        stockBySize: { M: stockM, L: 15 },
      },
    ],
    description: "Shell",
    specifications: {
      concept: "Technical shell",
      materials: "Ripstop nylon",
      fit: "Relaxed",
      care: "Cold wash",
    },
    styleTags: [],
    featured: true,
    isConcept: false,
    relatedProductSlugs: [],
  };
}

describe("cartRules", () => {
  it("adds and clamps new and existing items against stock and max quantity", () => {
    const product = makeProduct(4);
    const first = upsertBagItem([], product, "M", 2, "graphite");
    expect(first).toHaveLength(1);
    expect(first[0]?.quantity).toBe(2);

    const second = upsertBagItem(first, product, "M", 5, "graphite");
    expect(second[0]?.quantity).toBe(4);

    const highStock = makeProduct(20);
    const capped = upsertBagItem([], highStock, "L", 15, "graphite");
    expect(capped[0]?.quantity).toBe(MAX_BAG_ITEM_QUANTITY);
  });

  it("ignores out-of-stock additions and removes item when quantity drops to zero", () => {
    const outOfStock = makeProduct(0);
    expect(upsertBagItem([], outOfStock, "M", 1, "graphite")).toEqual([]);

    const product = makeProduct(5, 300_000);
    const items = upsertBagItem([], product, "M", 2, "graphite");
    const firstId = items[0]?.id ?? "";
    expect(firstId).not.toBe("");

    const updated = updateBagItemQuantity(items, firstId, 4);
    expect(calculateBagSummary(updated)).toEqual({ totalCount: 4, subtotal: 1_200_000 });

    const cleared = updateBagItemQuantity(updated, firstId, 0);
    expect(cleared).toEqual([]);
  });
});
