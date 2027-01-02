import { beforeEach, describe, expect, it, vi } from "vitest";

const findProduct = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("@/server/repositories/size.repository", () => ({
  findSizeRecommendationProduct: findProduct,
}));

import { sizeService } from "@/server/services/size.service";

const product = {
  id: "product-1",
  status: "ACTIVE" as const,
  sizeChart: {
    rows: [
      { size: "S", minHeight: 155, maxHeight: 168, minWeight: 48, maxWeight: 62 },
      { size: "M", minHeight: 166, maxHeight: 176, minWeight: 60, maxWeight: 73 },
      { size: "L", minHeight: 174, maxHeight: 184, minWeight: 71, maxWeight: 85 },
    ],
  },
  colors: [
    {
      name: "Black",
      variants: [
        { size: "S", stock: 0 },
        { size: "M", stock: 4 },
        { size: "L", stock: 2 },
      ],
    },
  ],
};

describe("sizeService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses the product size chart and current color stock", async () => {
    findProduct.mockResolvedValue(product);

    const result = await sizeService.recommend({
      productId: "product-1",
      colorName: "black",
      heightCm: 172,
      weightKg: 68,
      fitPreference: "regular",
    });

    expect(result.kind).toBe("recommended");
    expect(result.recommendedSize).toBe("M");
    expect(result.isRecommendedInStock).toBe(true);
  });

  it("does not use a global chart when the product chart is missing", async () => {
    findProduct.mockResolvedValue({ ...product, sizeChart: null });

    const result = await sizeService.recommend({
      productId: "product-1",
      colorName: "Black",
      heightCm: 172,
      weightKg: 68,
      fitPreference: "regular",
    });

    expect(result.kind).toBe("unavailable");
  });

  it("does not use chart rows for sizes unavailable in the selected color", async () => {
    findProduct.mockResolvedValue({
      ...product,
      colors: [{ name: "Black", variants: [{ size: "XL", stock: 3 }] }],
    });

    const result = await sizeService.recommend({
      productId: "product-1",
      colorName: "Black",
      heightCm: 172,
      weightKg: 68,
      fitPreference: "regular",
    });

    expect(result.kind).toBe("unavailable");
  });

  it("returns one-size for a one-size product", async () => {
    findProduct.mockResolvedValue({
      ...product,
      sizeChart: null,
      colors: [{ name: "Black", variants: [{ size: null, stock: 3 }] }],
    });

    const result = await sizeService.recommend({
      productId: "product-1",
      colorName: "Black",
      heightCm: 172,
      weightKg: 68,
      fitPreference: "regular",
    });

    expect(result.kind).toBe("one_size");
  });
});
