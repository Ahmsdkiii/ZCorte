import { ALL_SIZES, type ProductSize } from "@/models/types/product";

export type FitPreference = "slim" | "regular" | "relaxed";

export interface SizeChartBand {
  size: ProductSize;
  minHeight: number;
  maxHeight: number;
  minWeight: number;
  maxWeight: number;
}

export interface SizeRecommendationInput {
  heightCm: number;
  weightKg: number;
  fitPreference: FitPreference;
  availableSizes: readonly ProductSize[];
  stockBySize?: Partial<Record<ProductSize, number>>;
  oneSize?: boolean;
  oneSizeStock?: number;
  sizeChart?: readonly SizeChartBand[];
}

export interface SizeRecommendationResult {
  kind: "recommended" | "one_size" | "out_of_range" | "unavailable";
  recommendedSize: ProductSize | null;
  alternativeSize: ProductSize | null;
  isRecommendedInStock: boolean;
  isAlternativeInStock: boolean;
  message: string;
  disclaimer: string;
}

export const HEIGHT_MIN_CM = 130;
export const HEIGHT_MAX_CM = 220;
export const WEIGHT_MIN_KG = 30;
export const WEIGHT_MAX_KG = 200;

export const SMART_SIZE_DISCLAIMER =
  "This recommendation is an estimate based on ZCorté standard measurements and does not guarantee exact fit.";

export const SMART_SIZE_UNAVAILABLE_MESSAGE =
  "A size guide is not available for this product yet. Please use the product measurements or contact support.";

export const DEFAULT_SIZE_CHART: readonly SizeChartBand[] = [
  { size: "S", minHeight: 155, maxHeight: 168, minWeight: 48, maxWeight: 62 },
  { size: "M", minHeight: 166, maxHeight: 176, minWeight: 60, maxWeight: 73 },
  { size: "L", minHeight: 174, maxHeight: 184, minWeight: 71, maxWeight: 85 },
  { size: "XL", minHeight: 182, maxHeight: 196, minWeight: 83, maxWeight: 105 },
];

function checkSizeInStock(
  size: ProductSize | null,
  availableSizes: readonly ProductSize[],
  stockBySize?: Partial<Record<ProductSize, number>>
): boolean {
  if (!size) return false;
  if (!availableSizes.includes(size)) return false;
  if (!stockBySize) return true;
  return (stockBySize[size] ?? 0) > 0;
}

function clampIndex(idx: number, length: number): number {
  return Math.max(0, Math.min(length - 1, idx));
}

function computeBaseSizeIndex(
  heightCm: number,
  weightKg: number,
  chart: readonly SizeChartBand[]
): number {
  let bestIdx = 0;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < chart.length; i += 1) {
    const band = chart[i];
    if (!band) continue;
    const midHeight = (band.minHeight + band.maxHeight) / 2;
    const midWeight = (band.minWeight + band.maxWeight) / 2;
    const heightSpan = Math.max(1, (band.maxHeight - band.minHeight) / 2);
    const weightSpan = Math.max(1, (band.maxWeight - band.minWeight) / 2);

    const hDist = Math.abs(heightCm - midHeight) / heightSpan;
    const wDist = Math.abs(weightKg - midWeight) / weightSpan;
    // Weight carries slightly higher signal for garment chest/waist fit
    const score = hDist * 0.45 + wDist * 0.55;

    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function isWithinSupportedBounds(heightCm: number, weightKg: number): boolean {
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg)) return false;
  return (
    heightCm >= HEIGHT_MIN_CM &&
    heightCm <= HEIGHT_MAX_CM &&
    weightKg >= WEIGHT_MIN_KG &&
    weightKg <= WEIGHT_MAX_KG
  );
}

function resolveTargetSizeIndex(
  baseIdx: number,
  weightKg: number,
  fitPreference: FitPreference,
  chart: readonly SizeChartBand[]
): number {
  if (fitPreference === "relaxed") {
    return clampIndex(baseIdx + 1, chart.length);
  }
  if (fitPreference !== "slim" || baseIdx === 0) {
    return baseIdx;
  }
  const currentBand = chart[baseIdx];
  const isNearLowerEdge =
    currentBand !== undefined && weightKg <= (currentBand.minWeight + currentBand.maxWeight) / 2;
  return isNearLowerEdge ? clampIndex(baseIdx - 1, chart.length) : baseIdx;
}

function resolveAlternativeSize(
  targetIdx: number,
  recommendedSize: ProductSize,
  fitPreference: FitPreference,
  chart: readonly SizeChartBand[]
): ProductSize | null {
  let altIdx = targetIdx < chart.length - 1 ? targetIdx + 1 : Math.max(0, targetIdx - 1);
  if (fitPreference === "slim") {
    altIdx = clampIndex(targetIdx + 1, chart.length);
  } else if (fitPreference === "relaxed" && targetIdx > 0) {
    altIdx = clampIndex(targetIdx - 1, chart.length);
  }
  const altBand = chart[altIdx];
  return altBand && altBand.size !== recommendedSize ? altBand.size : null;
}

const FIT_LABELS: Record<FitPreference, string> = {
  slim: "a closer, tailored silhouette",
  regular: "a balanced everyday fit",
  relaxed: "extra room and drape",
};

function buildRecommendationMessage(params: {
  recommendedSize: ProductSize;
  alternativeSize: ProductSize | null;
  isRecommendedInStock: boolean;
  isAlternativeInStock: boolean;
  fitPreference: FitPreference;
}): string {
  const {
    recommendedSize,
    alternativeSize,
    isRecommendedInStock,
    isAlternativeInStock,
    fitPreference,
  } = params;
  const fitLabel = FIT_LABELS[fitPreference];

  if (isRecommendedInStock) {
    return `Size ${recommendedSize} is recommended for ${fitLabel}.`;
  }
  if (alternativeSize && isAlternativeInStock) {
    return `Size ${recommendedSize} is currently out of stock. Size ${alternativeSize} is available as an alternative.`;
  }
  return `Size ${recommendedSize} is recommended for ${fitLabel}, though this colorway is currently out of stock in ${recommendedSize}.`;
}

export function recommendSize(input: SizeRecommendationInput): SizeRecommendationResult {
  const {
    heightCm,
    weightKg,
    fitPreference,
    availableSizes,
    stockBySize,
    oneSize = false,
    oneSizeStock,
    sizeChart = DEFAULT_SIZE_CHART,
  } = input;

  if (oneSize || availableSizes.length === 0) {
    const isInStock = oneSizeStock === undefined || oneSizeStock > 0;
    return {
      kind: "one_size",
      recommendedSize: null,
      alternativeSize: null,
      isRecommendedInStock: isInStock,
      isAlternativeInStock: false,
      message: isInStock
        ? "This piece is designed as One Size with an adaptable silhouette."
        : "This One Size piece is currently out of stock.",
      disclaimer: SMART_SIZE_DISCLAIMER,
    };
  }

  if (!isWithinSupportedBounds(heightCm, weightKg)) {
    return {
      kind: "out_of_range",
      recommendedSize: null,
      alternativeSize: null,
      isRecommendedInStock: false,
      isAlternativeInStock: false,
      message: `Please enter height between ${HEIGHT_MIN_CM}–${HEIGHT_MAX_CM} cm and weight between ${WEIGHT_MIN_KG}–${WEIGHT_MAX_KG} kg.`,
      disclaimer: SMART_SIZE_DISCLAIMER,
    };
  }

  const orderedSizes = ALL_SIZES.filter((s) => availableSizes.includes(s));
  const activeChart = sizeChart.filter((band) => orderedSizes.includes(band.size));
  const chartToUse = activeChart.length > 0 ? activeChart : DEFAULT_SIZE_CHART;

  const baseIdx = computeBaseSizeIndex(heightCm, weightKg, chartToUse);
  const targetIdx = resolveTargetSizeIndex(baseIdx, weightKg, fitPreference, chartToUse);
  const recommendedSize = chartToUse[targetIdx]?.size ?? orderedSizes[0] ?? "M";
  const alternativeSize = resolveAlternativeSize(
    targetIdx,
    recommendedSize,
    fitPreference,
    chartToUse
  );

  const isRecommendedInStock = checkSizeInStock(recommendedSize, availableSizes, stockBySize);
  const isAlternativeInStock = checkSizeInStock(alternativeSize, availableSizes, stockBySize);

  return {
    kind: "recommended",
    recommendedSize,
    alternativeSize,
    isRecommendedInStock,
    isAlternativeInStock,
    message: buildRecommendationMessage({
      recommendedSize,
      alternativeSize,
      isRecommendedInStock,
      isAlternativeInStock,
      fitPreference,
    }),
    disclaimer: SMART_SIZE_DISCLAIMER,
  };
}
