import type { Product, ProductCategory, ProductColorId, ProductSize } from "@/models/types/product";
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

export function findFirstInStockVariant(product: Product): {
  colorId: ProductColorId;
  size: ProductSize | null;
} | null {
  for (const color of product.colors) {
    if (product.sizes.length === 0) {
      if (getProductStock(product, color.id, null) > 0) {
        return { colorId: color.id, size: null };
      }
      continue;
    }

    const availableSizes = getAvailableSizes(product, color.id);
    const firstSize = availableSizes[0];
    if (firstSize) {
      return { colorId: color.id, size: firstSize };
    }
  }
  return null;
}

function findSharedColorName(baseProduct: Product, candidate: Product): string | null {
  const baseColorIds = new Set(baseProduct.colors.map((c) => c.id.toLowerCase()));
  for (const color of candidate.colors) {
    if (baseColorIds.has(color.id.toLowerCase())) {
      return color.name;
    }
  }
  return null;
}

function scoreCandidate(
  baseProduct: Product,
  candidate: Product
): { score: number; reason: string } {
  let score = 10;
  const reasons: string[] = [];

  if (candidate.collection === baseProduct.collection) {
    score += 40;
    reasons.push(`Same expression · ${candidate.collection.toUpperCase()}`);
  }

  const sharedColor = findSharedColorName(baseProduct, candidate);
  if (sharedColor) {
    score += 30;
    reasons.push(`Matching tone · ${sharedColor}`);
  }

  if (candidate.featured) {
    score += 10;
  }

  if (reasons.length === 0) {
    reasons.push(`Complementary · ${SLOT_LABELS[candidate.category]}`);
  }

  return {
    score,
    reason: reasons[0] ?? `Complementary · ${candidate.category.toUpperCase()}`,
  };
}

export function buildSmartOutfit(
  baseProduct: Product,
  catalog: readonly Product[],
  maxItems = 3
): OutfitSuggestion[] {
  const targetSlots = COMPLEMENTARY_SLOTS[baseProduct.category];
  const suggestions: OutfitSuggestion[] = [];

  for (const slot of targetSlots) {
    if (suggestions.length >= maxItems) break;

    const candidates = catalog
      .filter((item) => item.id !== baseProduct.id && item.category === slot)
      .map((item) => {
        const defaultVariant = findFirstInStockVariant(item);
        if (!defaultVariant) return null;
        const { score, reason } = scoreCandidate(baseProduct, item);
        return {
          slot,
          slotLabel: SLOT_LABELS[slot],
          product: item,
          score,
          reason,
          defaultColorId: defaultVariant.colorId,
          defaultSize: defaultVariant.size,
        };
      })
      .filter((entry): entry is OutfitSuggestion => entry !== null);

    candidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.product.slug.localeCompare(b.product.slug);
    });

    const best = candidates[0];
    if (best) {
      suggestions.push(best);
    }
  }

  return suggestions;
}
