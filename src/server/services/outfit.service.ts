import "server-only";

import { buildSmartOutfit, type OutfitSuggestion } from "@/models/domain/outfitRules";
import { mapDbProductToDomain } from "@/models/mappers/product.mapper";
import type { Product } from "@/models/types/product";
import { outfitRepository } from "@/server/repositories/outfit.repository";

export const outfitService = {
  async suggestForProduct(baseProduct: Product): Promise<OutfitSuggestion[]> {
    const candidates = await outfitRepository.findCandidates(baseProduct.id);
    return buildSmartOutfit(baseProduct, candidates.map(mapDbProductToDomain), 3);
  },
};
