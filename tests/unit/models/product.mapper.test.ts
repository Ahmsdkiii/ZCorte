import { describe, expect, it } from "vitest";

import { mapDbProductToDomain } from "@/models/mappers/product.mapper";
import type { DbProductRecord } from "@/models/types/product";

function createSizedProductFixture(): DbProductRecord {
  return {
    id: "prod_1",
    slug: "utility-overshirt",
    name: "Utility Overshirt",
    price: 1250000,
    description: "Everyday overshirt.",
    featured: true,
    fit: "RELAXED",
    material: "Cotton nylon canvas",
    styleTags: ["utility", 7, "layering"],
    specifications: {
      fit: "Relaxed articulated silhouette.",
      care: "Gentle wash cold.",
    },
    collection: { slug: "tactix" },
    category: { slug: "outerwear" },
    colors: [
      {
        id: "col_graphite",
        name: "Graphite",
        swatchHex: "#343939",
        family: "NEUTRAL",
        images: [
          { url: "/images/ctx-2.webp", view: "CONTEXT", sortOrder: 3 },
          { url: "/images/back.webp", view: "BACK", sortOrder: 1 },
          { url: "/images/front.webp", view: "FRONT", sortOrder: 0 },
          { url: "/images/ctx-1.webp", view: "CONTEXT", sortOrder: 2 },
        ],
        variants: [
          { id: "var_g_xl", size: "XL", stock: 4 },
          { id: "var_g_s", size: "S", stock: 12 },
          { id: "var_g_m", size: "M", stock: 0 },
          { id: "var_g_l", size: "L", stock: 8 },
        ],
      },
      {
        id: "col_olive",
        name: "Olive",
        swatchHex: "#676b4c",
        family: "EARTH",
        images: [{ url: "/images/olive-front.webp", view: "FRONT", sortOrder: 0 }],
        variants: [
          { id: "var_o_s", size: "S", stock: 5 },
          { id: "var_o_m", size: "M", stock: 2 },
          { id: "var_o_l", size: "L", stock: 0 },
        ],
      },
    ],
    relationsFrom: [
      { sortOrder: 1, targetProduct: { slug: "movement-tee", status: "ACTIVE" } },
      { sortOrder: 0, targetProduct: { slug: "transit-sling", status: "ACTIVE" } },
      { sortOrder: 2, targetProduct: { slug: "archived-vest", status: "ARCHIVED" } },
    ],
  };
}

describe("mapDbProductToDomain", () => {
  it("maps sized product fields, variantIds, unavailableSizes, specs, and active relations", () => {
    const mapped = mapDbProductToDomain(createSizedProductFixture());

    expect(mapped.collection).toBe("tactix");
    expect(mapped.category).toBe("outerwear");
    expect(mapped.sizes).toEqual(["S", "M", "L", "XL"]);
    expect(mapped.isConcept).toBe(false);
    expect(mapped.contextImages).toEqual(["/images/ctx-1.webp", "/images/ctx-2.webp"]);
    expect(mapped.relatedProductSlugs).toEqual(["transit-sling", "movement-tee"]);
    expect(mapped.styleTags).toEqual(["utility", "layering"]);
    expect(mapped.specifications).toEqual({
      concept: "",
      materials: "Cotton nylon canvas",
      fit: "Relaxed articulated silhouette.",
      care: "Gentle wash cold.",
    });

    const graphite = mapped.colors[0];
    expect(graphite).toEqual({
      id: "graphite",
      name: "Graphite",
      family: "NEUTRAL",
      swatch: "#343939",
      images: { front: "/images/front.webp", back: "/images/back.webp" },
      stockBySize: { S: 12, M: 0, L: 8, XL: 4 },
      variantIdBySize: { S: "var_g_s", M: "var_g_m", L: "var_g_l", XL: "var_g_xl" },
    });

    const olive = mapped.colors[1];
    expect(olive).toEqual({
      id: "olive",
      name: "Olive",
      family: "EARTH",
      swatch: "#676b4c",
      images: { front: "/images/olive-front.webp", back: "/images/olive-front.webp" },
      unavailableSizes: ["XL"],
      stockBySize: { S: 5, M: 2, L: 0 },
      variantIdBySize: { S: "var_o_s", M: "var_o_m", L: "var_o_l" },
    });
  });

  it("maps one-size products and falls back safely for empty material/specs", () => {
    const mapped = mapDbProductToDomain({
      id: "prod_2",
      slug: "transit-sling",
      name: "Transit Sling",
      price: 650000,
      description: "Crossbody sling.",
      featured: false,
      fit: "REGULAR",
      material: " ",
      styleTags: { invalid: true },
      specifications: { materials: "Recycled ripstop nylon" },
      collection: { slug: "tactix" },
      category: { slug: "accessories" },
      colors: [
        {
          id: "col_slate",
          name: "Slate Blue",
          swatchHex: "#445566",
          family: "WARM",
          images: [],
          variants: [{ id: "var_one", size: null, stock: 7 }],
        },
      ],
    });

    expect(mapped.sizes).toEqual([]);
    expect(mapped.colors[0]).toEqual({
      id: "slate-blue",
      name: "Slate Blue",
      family: "WARM",
      swatch: "#445566",
      images: { front: "", back: "" },
      stockOneSize: 7,
      variantIdOneSize: "var_one",
    });
    expect(mapped.specifications).toEqual({
      concept: "",
      materials: "Recycled ripstop nylon",
      fit: "Regular fit",
      care: "",
    });
    expect(mapped.relatedProductSlugs).toEqual([]);
    expect(mapped.styleTags).toBeUndefined();
  });
});
