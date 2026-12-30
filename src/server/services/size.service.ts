import "server-only";

import { AppError } from "@/server/lib/errors";
import {
  recommendSize,
  SMART_SIZE_DISCLAIMER,
  SMART_SIZE_UNAVAILABLE_MESSAGE,
  type SizeChartBand,
  type SizeRecommendationResult,
} from "@/models/domain/sizeRules";
import { ALL_SIZES, type ProductSize } from "@/models/types/product";
import {
  findSizeRecommendationProduct,
  type SizeChartRowRecord,
  type SizeRecommendationRecord,
} from "@/server/repositories/size.repository";
import type { SizeRecommendationInput } from "@/validators/size.schema";

function isProductSize(value: string): value is ProductSize {
  return (ALL_SIZES as readonly string[]).includes(value);
}

function toSizeChart(rows: SizeChartRowRecord[]): SizeChartBand[] {
  return ALL_SIZES.flatMap((size) => {
    const row = rows.find((candidate) => candidate.size === size);
    if (!row) return [];
    if (
      !isProductSize(row.size) ||
      row.minHeight === null ||
      row.maxHeight === null ||
      row.minWeight === null ||
      row.maxWeight === null
    ) {
      return [];
    }
    return [
      {
        size: row.size,
        minHeight: row.minHeight,
        maxHeight: row.maxHeight,
        minWeight: row.minWeight,
        maxWeight: row.maxWeight,
      },
    ];
  });
}

function unavailableRecommendation(): SizeRecommendationResult {
  return {
    kind: "unavailable",
    recommendedSize: null,
    alternativeSize: null,
    isRecommendedInStock: false,
    isAlternativeInStock: false,
    message: SMART_SIZE_UNAVAILABLE_MESSAGE,
    disclaimer: SMART_SIZE_DISCLAIMER,
  };
}

function getColorRecord(product: SizeRecommendationRecord, colorName: string) {
  const normalizedName = colorName.trim().toLocaleLowerCase();
  return product.colors.find((color) => color.name.toLocaleLowerCase() === normalizedName);
}

function getAvailableSizes(color: NonNullable<ReturnType<typeof getColorRecord>>): ProductSize[] {
  return ALL_SIZES.filter((size) => color.variants.some((variant) => variant.size === size));
}

function getStockBySize(color: NonNullable<ReturnType<typeof getColorRecord>>) {
  const stockBySize: Partial<Record<ProductSize, number>> = {};
  for (const variant of color.variants) {
    if (variant.size && isProductSize(variant.size)) stockBySize[variant.size] = variant.stock;
  }
  return stockBySize;
}

export const sizeService = {
  async recommend(input: SizeRecommendationInput): Promise<SizeRecommendationResult> {
    const product = await findSizeRecommendationProduct(input.productId);
    if (!product) throw new AppError("NOT_FOUND", "Product not found or unavailable.");

    const color = getColorRecord(product, input.colorName);
    if (!color) throw new AppError("NOT_FOUND", "Product color not found.");

    const availableSizes = getAvailableSizes(color);
    const oneSize =
      color.variants.length > 0 && color.variants.every((variant) => variant.size === null);
    if (oneSize) {
      return recommendSize({
        ...input,
        availableSizes: [],
        oneSize: true,
        oneSizeStock: color.variants[0]?.stock ?? 0,
      });
    }

    const sizeChart = toSizeChart(product.sizeChart?.rows ?? []).filter((band) =>
      availableSizes.includes(band.size)
    );
    if (availableSizes.length === 0 || sizeChart.length === 0) return unavailableRecommendation();

    return recommendSize({
      ...input,
      availableSizes,
      stockBySize: getStockBySize(color),
      sizeChart,
    });
  },
};
