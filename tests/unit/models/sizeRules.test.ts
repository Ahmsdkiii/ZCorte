import { describe, expect, it } from "vitest";
import { SMART_SIZE_DISCLAIMER, recommendSize } from "@/models/domain/sizeRules";

describe("recommendSize (FR-034)", () => {
  const fullSizes = ["S", "M", "L", "XL"] as const;

  it("handles one-size products gracefully", () => {
    const result = recommendSize({
      heightCm: 175,
      weightKg: 70,
      fitPreference: "regular",
      availableSizes: [],
      oneSize: true,
    });

    expect(result.kind).toBe("one_size");
    expect(result.recommendedSize).toBeNull();
    expect(result.disclaimer).toBe(SMART_SIZE_DISCLAIMER);
  });

  it("returns out_of_range warning when height or weight is outside supported bounds", () => {
    const tooShort = recommendSize({
      heightCm: 120,
      weightKg: 60,
      fitPreference: "regular",
      availableSizes: fullSizes,
    });
    expect(tooShort.kind).toBe("out_of_range");
    expect(tooShort.recommendedSize).toBeNull();

    const tooHeavy = recommendSize({
      heightCm: 175,
      weightKg: 230,
      fitPreference: "regular",
      availableSizes: fullSizes,
    });
    expect(tooHeavy.kind).toBe("out_of_range");
  });

  it("recommends M for average build with regular fit and sizes up for relaxed fit", () => {
    const regular = recommendSize({
      heightCm: 172,
      weightKg: 67,
      fitPreference: "regular",
      availableSizes: fullSizes,
      stockBySize: { S: 5, M: 4, L: 3, XL: 2 },
    });

    expect(regular.kind).toBe("recommended");
    expect(regular.recommendedSize).toBe("M");
    expect(regular.isRecommendedInStock).toBe(true);
    expect(regular.disclaimer).toBe(SMART_SIZE_DISCLAIMER);

    const relaxed = recommendSize({
      heightCm: 172,
      weightKg: 67,
      fitPreference: "relaxed",
      availableSizes: fullSizes,
      stockBySize: { S: 5, M: 4, L: 3, XL: 2 },
    });

    expect(relaxed.recommendedSize).toBe("L");
    expect(relaxed.alternativeSize).toBe("M");
  });

  it("flags out-of-stock recommended size and suggests an in-stock alternative", () => {
    const result = recommendSize({
      heightCm: 179,
      weightKg: 78,
      fitPreference: "regular",
      availableSizes: fullSizes,
      stockBySize: { S: 3, M: 2, L: 0, XL: 5 },
    });

    expect(result.kind).toBe("recommended");
    expect(result.recommendedSize).toBe("L");
    expect(result.isRecommendedInStock).toBe(false);
    expect(result.alternativeSize).toBe("XL");
    expect(result.isAlternativeInStock).toBe(true);
    expect(result.message).toContain("out of stock");
  });
});
