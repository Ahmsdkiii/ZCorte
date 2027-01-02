import { describe, expect, it } from "vitest";

import { buildAdminProductPayload } from "@/models/domain/adminProductFormRules";
import { adminProductInputSchema } from "@/validators/admin-product.schema";

describe("buildAdminProductPayload", () => {
  it("produces a valid strict AdminProductInput with S-XL variants for apparel", () => {
    const payload = buildAdminProductPayload({
      name: "Urban Tactical Shell",
      price: 890_000,
      description: "Weather-resistant modular shell crafted in Bandung.",
      collectionSlug: "tactix",
      categorySlug: "outerwear",
      material: "3-Layer Ripstop Nylon",
      fit: "REGULAR",
      status: "ACTIVE",
      featured: true,
      colorName: "Olive",
      swatchHex: "#555B4A",
      colorFamily: "EARTH",
      imageUrl: "/images/products/trail-shell-olive-front.webp",
      initialStock: 10,
    });

    const parsed = adminProductInputSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    expect(payload.colors[0]?.variants).toHaveLength(4);
    expect(payload.colors[0]?.variants.map((v) => v.size)).toEqual(["S", "M", "L", "XL"]);
  });

  it("produces a single One-Size variant for accessories", () => {
    const payload = buildAdminProductPayload({
      name: "Transit Modular Pouch",
      price: 320_000,
      description: "Compact sling pouch for daily carry.",
      collectionSlug: "tactix",
      categorySlug: "accessories",
      material: "Cordura Ballistic 500D",
      fit: "REGULAR",
      status: "DRAFT",
      featured: false,
      colorName: "Graphite",
      swatchHex: "#2F3136",
      colorFamily: "NEUTRAL",
      imageUrl: "/images/products/transit-sling-graphite-front.webp",
      initialStock: 15,
    });

    const parsed = adminProductInputSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    expect(payload.colors[0]?.variants).toHaveLength(1);
    expect(payload.colors[0]?.variants[0]?.size).toBeNull();
  });
});
