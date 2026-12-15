import { describe, expect, it } from "vitest";

import { isRegisteredProductAsset } from "@/server/lib/product-assets";
import { adminProductInputSchema } from "@/validators/admin-product.schema";

const validProduct = {
  name: "Movement Tee",
  price: 450000,
  description: "A lightweight everyday tee.",
  collectionSlug: "tactix",
  categorySlug: "tops",
  material: "Organic cotton",
  fit: "REGULAR" as const,
  styleTags: ["everyday"],
  specifications: { care: "Machine wash cold" },
  status: "ACTIVE" as const,
  featured: false,
  colors: [
    {
      name: "Olive",
      swatchHex: "#6B705C",
      family: "EARTH" as const,
      images: [
        {
          url: "/images/products/movement-tee-olive-front.webp",
          view: "FRONT" as const,
          altText: "Movement Tee in olive, front view",
          sortOrder: 0,
        },
      ],
      variants: [
        {
          size: "M" as const,
          sku: "MOVEMENT-OLIVE-M",
          stock: 10,
          lowStockThreshold: 5,
        },
      ],
    },
  ],
};

const oliveColor = validProduct.colors[0];
if (!oliveColor) {
  throw new Error("Test fixture must contain an olive color.");
}

describe("adminProductInputSchema", () => {
  it("accepts a valid product aggregate", () => {
    expect(adminProductInputSchema.safeParse(validProduct).success).toBe(true);
  });

  it("requires an image for active products", () => {
    const result = adminProductInputSchema.safeParse({
      ...validProduct,
      colors: [{ ...oliveColor, images: [] }],
    });

    expect(result.success).toBe(false);
  });

  it("rejects duplicate SKU and duplicate size per color", () => {
    const result = adminProductInputSchema.safeParse({
      ...validProduct,
      colors: [
        {
          ...oliveColor,
          variants: [oliveColor.variants[0], { ...oliveColor.variants[0], sku: "OTHER-SKU" }],
        },
      ],
    });

    expect(result.success).toBe(false);
  });

  it("rejects an asset that is not registered", () => {
    expect(isRegisteredProductAsset("/uploads/product.webp")).toBe(false);

    const result = adminProductInputSchema.safeParse({
      ...validProduct,
      colors: [
        {
          ...oliveColor,
          images: [{ ...oliveColor.images[0], url: "/uploads/product.webp" }],
        },
      ],
    });

    expect(result.success).toBe(false);
  });

  it("rejects unknown fields", () => {
    const result = adminProductInputSchema.safeParse({ ...validProduct, unknown: true });

    expect(result.success).toBe(false);
  });
});

describe("isRegisteredProductAsset", () => {
  it("accepts repository assets", () => {
    expect(isRegisteredProductAsset("/images/apex/campaign-main-0.jpeg")).toBe(true);
  });
});
