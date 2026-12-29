import { describe, expect, it } from "vitest";

import { getSelectedVariantId } from "@/models/domain/productRules";
import type { Product } from "@/models/types/product";

const sizedProduct: Product = {
  id: "prod_1",
  slug: "utility-overshirt",
  name: "Utility Overshirt",
  collection: "tactix",
  category: "outerwear",
  price: 1250000,
  featured: true,
  description: "Overshirt.",
  sizes: ["S", "M"],
  colors: [
    {
      id: "graphite",
      name: "Graphite",
      swatch: "#343939",
      images: { front: "/f.webp", back: "/b.webp" },
      stockBySize: { S: 5, M: 3 },
      variantIdBySize: { S: "var_g_s", M: "var_g_m" },
    },
  ],
  isConcept: false,
  specifications: { concept: "", materials: "Cotton", fit: "Regular", care: "" },
  relatedProductSlugs: [],
};

const oneSizeProduct: Product = {
  ...sizedProduct,
  id: "prod_2",
  slug: "transit-sling",
  category: "accessories",
  sizes: [],
  colors: [
    {
      id: "slate-blue",
      name: "Slate Blue",
      swatch: "#445566",
      images: { front: "/f.webp", back: "/b.webp" },
      stockOneSize: 7,
      variantIdOneSize: "var_one_slate",
    },
  ],
};

describe("getSelectedVariantId", () => {
  it("resolves variantId for sized and one-size products", () => {
    expect(getSelectedVariantId(sizedProduct, "graphite", "M")).toBe("var_g_m");
    expect(getSelectedVariantId(sizedProduct, "graphite", null)).toBeNull();
    expect(getSelectedVariantId(oneSizeProduct, "slate-blue", null)).toBe("var_one_slate");
  });
});
