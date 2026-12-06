import "server-only";

import { buildSmartOutfit, type OutfitSuggestion } from "@/models/domain/outfitRules";
import type { Product } from "@/models/types/product";
import { productService } from "@/server/services/product.service";

export const outfitService = {
  async suggestForProduct(baseProduct: Product): Promise<OutfitSuggestion[]> {
    const catalog = await productService.queryCatalogProducts({
      pageSize: 48,
      sort: "featured",
    });

    return buildSmartOutfit(baseProduct, catalog.items, 3);
  },
};

