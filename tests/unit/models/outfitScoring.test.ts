import { describe, expect, it } from "vitest";

import { buildSmartOutfit } from "@/models/domain/outfitRules";
import { makeProduct } from "./helpers/outfitFixtures";

describe("outfit scoring (FR-033)", () => {
  it("chooses an in-stock exact color before an earlier family match", () => {
    const base = makeProduct({
      id: "p-color-base",
      slug: "color-base",
      name: "Color Base",
      collection: "tactix",
      category: "tops",
      colorFamily: "NEUTRAL",
    });
    const candidate = makeProduct({
      id: "p-color-candidate",
      slug: "color-candidate",
      name: "Color Candidate",
      collection: "outdoor",
      category: "outerwear",
      colors: [
        {
          id: "olive",
          name: "Olive",
          family: "NEUTRAL",
          swatch: "#676b4c",
          images: { front: "/olive.webp", back: "/olive.webp" },
          stockBySize: { M: 3 },
        },
        {
          id: "graphite",
          name: "Graphite",
          family: "COOL",
          swatch: "#343939",
          images: { front: "/graphite.webp", back: "/graphite.webp" },
          stockBySize: { M: 2 },
        },
      ],
    });

    const [suggestion] = buildSmartOutfit(base, [candidate]);

    expect(suggestion?.defaultColorId).toBe("graphite");
    expect(suggestion?.reason).toContain("Matching tone · Graphite");
  });

  it("ignores matching colors that have no in-stock variant", () => {
    const base = makeProduct({
      id: "p-color-base",
      slug: "color-base",
      name: "Color Base",
      collection: "tactix",
      category: "tops",
      colorFamily: "NEUTRAL",
    });
    const candidate = makeProduct({
      id: "p-color-candidate",
      slug: "color-candidate",
      name: "Color Candidate",
      collection: "outdoor",
      category: "outerwear",
      colors: [
        {
          id: "graphite",
          name: "Graphite",
          family: "NEUTRAL",
          swatch: "#343939",
          images: { front: "/graphite.webp", back: "/graphite.webp" },
          stockBySize: { M: 0 },
        },
        {
          id: "olive",
          name: "Olive",
          family: "EARTH",
          swatch: "#676b4c",
          images: { front: "/olive.webp", back: "/olive.webp" },
          stockBySize: { M: 3 },
        },
      ],
    });

    const [suggestion] = buildSmartOutfit(base, [candidate]);

    expect(suggestion?.defaultColorId).toBe("olive");
    expect(suggestion?.reason).toBe("Complementary · OUTER LAYER");
  });

  it("uses a shared color family when no stocked color name matches", () => {
    const base = makeProduct({
      id: "p-family-base",
      slug: "family-base",
      name: "Family Base",
      collection: "tactix",
      category: "tops",
      colorFamily: "NEUTRAL",
    });
    const candidate = makeProduct({
      id: "p-family-candidate",
      slug: "family-candidate",
      name: "Family Candidate",
      collection: "outdoor",
      category: "outerwear",
      colorId: "stone",
      colorName: "Stone",
      colorFamily: "NEUTRAL",
    });

    const [suggestion] = buildSmartOutfit(base, [candidate]);

    expect(suggestion).toMatchObject({
      score: 25,
      defaultColorId: "stone",
      reason: "Matching family · Neutral",
    });
  });

  it("caps shared style score at two tags and keeps reason priority", () => {
    const base = makeProduct({
      id: "p-style-base",
      slug: "style-base",
      name: "Style Base",
      collection: "tactix",
      category: "tops",
      styleTags: ["utility", "Utility", "layering", "daily"],
    });
    const candidate = makeProduct({
      id: "p-style-candidate",
      slug: "style-candidate",
      name: "Style Candidate",
      collection: "tactix",
      category: "outerwear",
      colorId: "olive",
      colorName: "Olive",
      styleTags: ["utility", "layering", "daily"],
      featured: true,
    });

    const [suggestion] = buildSmartOutfit(base, [candidate]);

    expect(suggestion).toMatchObject({
      score: 80,
      reason: "Same expression · TACTIX",
    });
  });

  it("uses a shared style reason before the slot fallback", () => {
    const base = makeProduct({
      id: "p-style-base",
      slug: "style-base",
      name: "Style Base",
      collection: "tactix",
      category: "tops",
      styleTags: ["utility"],
    });
    const candidate = makeProduct({
      id: "p-style-candidate",
      slug: "style-candidate",
      name: "Style Candidate",
      collection: "outdoor",
      category: "outerwear",
      colorId: "olive",
      colorName: "Olive",
      styleTags: ["utility"],
    });

    const [suggestion] = buildSmartOutfit(base, [candidate]);

    expect(suggestion?.reason).toBe("Shared style · utility");
  });
});
