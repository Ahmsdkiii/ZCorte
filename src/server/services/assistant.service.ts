import "server-only";

import { auth } from "@/auth";
import { formatIDR } from "@/lib/utils";
import type { AssistantChatResponseDTO, AssistantProductCardDTO } from "@/models/types/assistant";
import type { Product, ProductSize } from "@/models/types/product";
import { orderQueryRepository } from "@/server/repositories/order-query.repository";
import { productService } from "@/server/services/product.service";
import { storeSettingsService } from "@/server/services/store-settings.service";

const DEFAULT_SUGGESTIONS = [
  "Recommend under Rp750k",
  "Show TACTIX gear",
  "How does checkout work?",
  "Check my latest order",
];

function computeProductAvailability(product: Product): {
  inStock: boolean;
  availableSizes: string[];
} {
  if (product.sizes.length === 0) {
    const total = product.colors.reduce((sum, c) => sum + (c.stockOneSize ?? 0), 0);
    return { inStock: total > 0, availableSizes: total > 0 ? ["One Size"] : [] };
  }

  const sizes = new Set<ProductSize>();
  for (const color of product.colors) {
    for (const size of product.sizes) {
      if ((color.stockBySize?.[size] ?? 0) > 0) sizes.add(size);
    }
  }
  const availableSizes = [...sizes];
  return { inStock: availableSizes.length > 0, availableSizes };
}

function mapProductToCard(product: Product): AssistantProductCardDTO {
  const { inStock, availableSizes } = computeProductAvailability(product);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    collectionName: product.collection.toUpperCase(),
    categoryName: product.category,
    image: product.colors[0]?.images.front ?? null,
    inStock,
    availableSizes,
  };
}

function extractMaxPrice(query: string): number | null {
  const lower = query.toLowerCase().replaceAll(".", "").replaceAll(",", "");
  const millionMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:jt|juta|m)\b/);
  if (millionMatch?.[1]) return Math.round(Number.parseFloat(millionMatch[1]) * 1_000_000);

  const thousandMatch = lower.match(/(\d+)\s*(?:k|rb|ribu)\b/);
  if (thousandMatch?.[1]) return Number.parseInt(thousandMatch[1], 10) * 1_000;

  const rawPriceMatch = lower.match(
    /(?:under|below|max|dibawah|budget|maks)\s*(?:rp)?\s*(\d{5,7})/
  );
  return rawPriceMatch?.[1] ? Number.parseInt(rawPriceMatch[1], 10) : null;
}

function detectCollection(lower: string): string | undefined {
  if (lower.includes("tactix")) return "tactix";
  if (lower.includes("apextive") || lower.includes("training") || lower.includes("gym")) {
    return "apextive";
  }
  if (lower.includes("outdoor") || lower.includes("trail") || lower.includes("hiking")) {
    return "outdoor";
  }
  return undefined;
}

function detectCategory(lower: string): string | undefined {
  if (/(outer|jacket|shell|overshirt|jaket)/.test(lower)) return "outerwear";
  if (/(tee|shirt|top|kaos|baju|atasan)/.test(lower)) return "tops";
  if (/(short|pant|bottom|celana|bawahan)/.test(lower)) return "bottoms";
  if (/(bag|sling|pack|tas|accessor)/.test(lower)) return "accessories";
  return undefined;
}

async function handleOrderStatusIntent(): Promise<AssistantChatResponseDTO> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return {
      reply:
        "To check your order status and tracking number, please sign in to your ZCorté account first via /login, then visit /account.",
      products: [],
      suggestions: ["How does checkout work?", "Show TACTIX gear", "Recommend under Rp750k"],
    };
  }

  const latestOrder = await orderQueryRepository.findLatestSummaryByUserId(userId);
  if (!latestOrder) {
    return {
      reply:
        "You don't have any orders on your account yet. Explore our catalog or ask me for gear recommendations by collection or budget.",
      products: [],
      suggestions: ["Show TACTIX gear", "Show OUTDOOR gear", "Recommend under Rp750k"],
    };
  }

  const trackingInfo = latestOrder.shippingCourier
    ? ` Dispatched via ${latestOrder.shippingCourier}${latestOrder.trackingNumber ? ` (AWB: ${latestOrder.trackingNumber})` : ""}.`
    : "";

  return {
    reply: `Your latest order #${latestOrder.orderNumber} is currently ${latestOrder.status.replace("_", " ")}.${trackingInfo} Open /account/orders/${latestOrder.orderNumber} to view your digital invoice and full timeline.`,
    products: [],
    suggestions: ["Show featured pieces", "How does shipping work?"],
  };
}

async function handleShippingFaqIntent(): Promise<AssistantChatResponseDTO> {
  const shipping = await storeSettingsService.getShippingSettings();
  const standardLabel = shipping.standard === 0 ? "Complimentary" : formatIDR(shipping.standard);
  const expressLabel = formatIDR(shipping.express);
  return {
    reply: `Checkout is quick: add items to your Bag, sign in, confirm your delivery address, and choose Standard (${standardLabel}, ${shipping.standardEta}) or Express (${expressLabel}, ${shipping.expressEta}) shipping. We accept Virtual Account, QRIS, and Card. Unpaid orders can be cancelled anytime from /account.`,
    products: [],
    suggestions: ["Show TACTIX gear", "Recommend under Rp750k", "Check my latest order"],
  };
}

async function handleCatalogFilterIntent(
  collection: string | undefined,
  category: string | undefined,
  maxPrice: number | null
): Promise<AssistantChatResponseDTO> {
  const catalog = await productService.queryCatalogProducts({
    collection,
    category,
    maxPrice: maxPrice ?? undefined,
    sort: maxPrice !== null ? "price-asc" : "featured",
    pageSize: 4,
  });

  const cards = catalog.items.map(mapProductToCard);
  if (cards.length === 0) {
    return {
      reply:
        "No active garments currently match those exact criteria in our live inventory. Try broadening your budget or browsing another expression.",
      products: [],
      suggestions: ["Show TACTIX gear", "Show APEXTIVE gear", "Show OUTDOOR gear"],
    };
  }

  const scopeLabel = [
    collection ? collection.toUpperCase() : null,
    category ?? null,
    maxPrice !== null ? `under Rp${maxPrice.toLocaleString("id-ID")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    reply: `Here are ${cards.length} live catalog ${cards.length === 1 ? "piece" : "pieces"} matching ${scopeLabel}. All prices and stock availability come directly from our database.`,
    products: cards,
    suggestions: ["How does checkout work?", "Show OUTDOOR gear", "Check my latest order"],
  };
}

async function handleKeywordSearchIntent(
  trimmed: string
): Promise<AssistantChatResponseDTO | null> {
  if (trimmed.length < 2 || trimmed.length > 60) return null;
  const catalog = await productService.queryCatalogProducts({ q: trimmed, pageSize: 4 });
  if (catalog.items.length === 0) return null;

  const cards = catalog.items.map(mapProductToCard);
  return {
    reply: `I found ${cards.length} matching ${cards.length === 1 ? "item" : "items"} in the ZCorté catalog for "${trimmed}".`,
    products: cards,
    suggestions: ["Recommend under Rp750k", "How does checkout work?"],
  };
}

async function handleShippingFaqIntent(): Promise<AssistantChatResponseDTO> {
  const shipping = await storeSettingsService.getShippingSettings();
  const standardLabel = shipping.standard === 0 ? "Complimentary" : formatIDR(shipping.standard);
  const expressLabel = formatIDR(shipping.express);
  return {
    reply: `Checkout is quick: add items to your Bag, sign in, confirm your delivery address, and choose Standard (${standardLabel}, ${shipping.standardEta}) or Express (${expressLabel}, ${shipping.expressEta}) shipping. We accept Virtual Account, QRIS, and Card. Unpaid orders can be cancelled anytime from /account.`,
    products: [],
    suggestions: ["Show TACTIX gear", "Recommend under Rp750k", "Check my latest order"],
  };
}

async function handleCatalogFilterIntent(
  collection: string | undefined,
  category: string | undefined,
  maxPrice: number | null
): Promise<AssistantChatResponseDTO> {
  const catalog = await productService.queryCatalogProducts({
    collection,
    category,
    maxPrice: maxPrice ?? undefined,
    sort: maxPrice !== null ? "price-asc" : "featured",
    pageSize: 4,
  });

  const cards = catalog.items.map(mapProductToCard);
  if (cards.length === 0) {
    return {
      reply:
        "No active garments currently match those exact criteria in our live inventory. Try broadening your budget or browsing another expression.",
      products: [],
      suggestions: ["Show TACTIX gear", "Show APEXTIVE gear", "Show OUTDOOR gear"],
    };
  }

  const scopeLabel = [
    collection ? collection.toUpperCase() : null,
    category ?? null,
    maxPrice !== null ? `under Rp${maxPrice.toLocaleString("id-ID")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    reply: `Here are ${cards.length} live catalog ${cards.length === 1 ? "piece" : "pieces"} matching ${scopeLabel}. All prices and stock availability come directly from our database.`,
    products: cards,
    suggestions: ["How does checkout work?", "Show OUTDOOR gear", "Check my latest order"],
  };
}

async function handleKeywordSearchIntent(
  trimmed: string
): Promise<AssistantChatResponseDTO | null> {
  if (trimmed.length < 2 || trimmed.length > 60) return null;
  const catalog = await productService.queryCatalogProducts({ q: trimmed, pageSize: 4 });
  if (catalog.items.length === 0) return null;

  const cards = catalog.items.map(mapProductToCard);
  return {
    reply: `I found ${cards.length} matching ${cards.length === 1 ? "item" : "items"} in the ZCorté catalog for "${trimmed}".`,
    products: cards,
    suggestions: ["Recommend under Rp750k", "How does checkout work?"],
  };
}

export const assistantService = {
  async respond(message: string): Promise<AssistantChatResponseDTO> {
    const lower = message.toLowerCase();

    if (/(order|pesanan|tracking|resi|status)/.test(lower)) {
      return handleOrderStatusIntent();
    }
    if (
      /(checkout|cara pesan|bayar|payment|shipping|ongkir|kurir|return|size|ukuran)/.test(lower)
    ) {
      return handleShippingFaqIntent();
    }

    const maxPrice = extractMaxPrice(message);
    const collection = detectCollection(lower);
    const category = detectCategory(lower);
    if (maxPrice !== null || collection || category) {
      return handleCatalogFilterIntent(collection, category, maxPrice);
    }

    const keywordResponse = await handleKeywordSearchIntent(message.trim());
    if (keywordResponse) return keywordResponse;

    const featured = await productService.getFeaturedProducts();
    return {
      reply:
        "I'm the ZCorté Shopping Assistant. I can recommend gear by collection (TACTIX, APEXTIVE, OUTDOOR), filter by budget, explain checkout & shipping, or check your order status. Here are our current featured pieces:",
      products: featured.slice(0, 3).map(mapProductToCard),
      suggestions: DEFAULT_SUGGESTIONS,
    };
  },
};
