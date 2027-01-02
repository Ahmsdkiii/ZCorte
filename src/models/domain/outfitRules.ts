import type {
  Product,
  ProductCategory,
  ProductColorFamily,
  ProductColorId,
  ProductColorVariant,
  ProductSize,
} from "@/models/types/product";
import { getAvailableSizes, getProductStock } from "@/models/domain/productRules";

export interface OutfitSuggestion {
  slot: ProductCategory;
  slotLabel: string;
  product: Product;
  score: number;
  reason: string;
  defaultColorId: ProductColorId;
  defaultSize: ProductSize | null;
}

interface InStockVariant {
  color: ProductColorVariant;
  size: ProductSize | null;
}

interface ColorMatch extends InStockVariant {
  kind: "name" | "family" | "none";
}

const COMPLEMENTARY_SLOTS: Record<ProductCategory, readonly ProductCategory[]> = {
  tops: ["outerwear", "bottoms", "accessories"],
  bottoms: ["tops", "outerwear", "accessories"],
  outerwear: ["tops", "bottoms", "accessories"],
  accessories: ["outerwear", "tops", "bottoms"],
};

const SLOT_LABELS: Record<ProductCategory, string> = {
  tops: "BASE LAYER / TOP",
  bottoms: "LOWER / BOTTOMS",
  outerwear: "OUTER LAYER",
  accessories: "MODULAR CARRY",
};

const COLOR_FAMILY_LABELS: Record<ProductColorFamily, string> = {
  NEUTRAL: "Neutral",
  EARTH: "Earth",
  COOL: "Cool",
  WARM: "Warm",
  BOLD: "Bold",
};

const SCORE = {
  BASE: 10,
  SAME_COLLECTION: 40,
  SAME_COLOR: 30,
  SAME_COLOR_FAMILY: 15,
  SHARED_STYLE_TAG: 10,
  FEATURED: 10,
} as const;

const MAX_SHARED_STYLE_TAGS = 2;

function findFirstInStockSize(
  product: Product,
  color: ProductColorVariant
): { size: ProductSize | null } | null {
  if (product.sizes.length === 0) {
    return getProductStock(product, color.id, null) > 0 ? { size: null } : null;
  }

  const availableSizes = new Set(getAvailableSizes(product, color.id));
  for (const size of product.sizes) {
    if (availableSizes.has(size) && getProductStock(product, color.id, size) > 0) {
      return { size };
    }
  }
  return null;
}

function getInStockVariants(product: Product): InStockVariant[] {
  const variants: InStockVariant[] = [];
  for (const color of product.colors) {
    const variant = findFirstInStockSize(product, color);
    if (variant) variants.push({ color, size: variant.size });
  }
  return variants;
}

export function findFirstInStockVariant(product: Product): {
  colorId: ProductColorId;
  size: ProductSize | null;
} | null {
  const firstVariant = getInStockVariants(product)[0];
  return firstVariant ? { colorId: firstVariant.color.id, size: firstVariant.size } : null;
}

function findColorMatch(baseProduct: Product, candidate: Product): ColorMatch | null {
  const baseVariants = getInStockVariants(baseProduct);
  const candidateVariants = getInStockVariants(candidate);
  const exactMatch = candidateVariants.find((candidateVariant) =>
    baseVariants.some(
      (baseVariant) =>
        baseVariant.color.name.toLowerCase() === candidateVariant.color.name.toLowerCase()
    )
  );
  if (exactMatch) return { ...exactMatch, kind: "name" };

  const familyMatch = candidateVariants.find(
    (candidateVariant) =>
      candidateVariant.color.family !== undefined &&
      baseVariants.some((baseVariant) => baseVariant.color.family === candidateVariant.color.family)
  );
  if (familyMatch) return { ...familyMatch, kind: "family" };

  const fallback = candidateVariants[0];
  return fallback ? { ...fallback, kind: "none" } : null;
}

function getSharedStyleTags(baseProduct: Product, candidate: Product): string[] {
  const baseTags = new Set((baseProduct.styleTags ?? []).map((tag) => tag.toLowerCase()));
  const sharedTags = new Map<string, string>();
  for (const tag of candidate.styleTags ?? []) {
    const normalizedTag = tag.toLowerCase();
    if (baseTags.has(normalizedTag) && !sharedTags.has(normalizedTag)) {
      sharedTags.set(normalizedTag, tag);
    }
  }
  return [...sharedTags.values()];
}

function scoreCandidate(
  baseProduct: Product,
  candidate: Product,
  colorMatch: ColorMatch
): { score: number; reason: string } {
  let score = SCORE.BASE;
  let reason: string | null = null;

  if (candidate.collection === baseProduct.collection) {
    score += SCORE.SAME_COLLECTION;
    reason = `Same expression · ${candidate.collection.toUpperCase()}`;
  }
  if (colorMatch.kind === "name") {
    score += SCORE.SAME_COLOR;
    reason ??= `Matching tone · ${colorMatch.color.name}`;
  } else if (colorMatch.kind === "family" && colorMatch.color.family) {
    score += SCORE.SAME_COLOR_FAMILY;
    reason ??= `Matching family · ${COLOR_FAMILY_LABELS[colorMatch.color.family]}`;
  }

  const sharedTags = getSharedStyleTags(baseProduct, candidate);
  score += Math.min(sharedTags.length, MAX_SHARED_STYLE_TAGS) * SCORE.SHARED_STYLE_TAG;
  reason ??= sharedTags[0] ? `Shared style · ${sharedTags[0]}` : null;

  if (candidate.featured) score += SCORE.FEATURED;
  return {
    score,
    reason: reason ?? `Complementary · ${SLOT_LABELS[candidate.category]}`,
  };
}

function buildSlotCandidates(
  baseProduct: Product,
  catalog: readonly Product[],
  slot: ProductCategory
): OutfitSuggestion[] {
  return catalog
    .filter((candidate) => candidate.id !== baseProduct.id && candidate.category === slot)
    .flatMap((candidate) => {
      const colorMatch = findColorMatch(baseProduct, candidate);
      if (!colorMatch) return [];
      const { score, reason } = scoreCandidate(baseProduct, candidate, colorMatch);
      return [
        {
          slot,
          slotLabel: SLOT_LABELS[slot],
          product: candidate,
          score,
          reason,
          defaultColorId: colorMatch.color.id,
          defaultSize: colorMatch.size,
        },
      ];
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.product.slug.localeCompare(b.product.slug);
    });
}

export function buildSmartOutfit(
  baseProduct: Product,
  catalog: readonly Product[],
  maxItems = 3
): OutfitSuggestion[] {
  const suggestions: OutfitSuggestion[] = [];
  for (const slot of COMPLEMENTARY_SLOTS[baseProduct.category]) {
    if (suggestions.length >= maxItems) break;
    const best = buildSlotCandidates(baseProduct, catalog, slot)[0];
    if (best) suggestions.push(best);
  }
  return suggestions;
}
