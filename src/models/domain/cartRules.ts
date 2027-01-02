import type { CartItem } from "@/models/types/cart";
import type { Product, ProductColorId, ProductSize } from "@/models/types/product";
import { buildCartItemId, getProductStock } from "@/models/domain/productRules";

export const MAX_BAG_ITEM_QUANTITY = 10;

export function upsertBagItem(
  items: readonly CartItem[],
  product: Product,
  size: ProductSize | null,
  quantity: number,
  colorId: ProductColorId
): CartItem[] {
  const availableStock = getProductStock(product, colorId, size);
  if (availableStock <= 0 || quantity <= 0) {
    return [...items];
  }

  const itemId = buildCartItemId(product.id, colorId, size);
  const existing = items.find((item) => item.id === itemId);
  if (!existing) {
    return [
      ...items,
      {
        id: itemId,
        product,
        colorId,
        size,
        quantity: Math.min(quantity, availableStock, MAX_BAG_ITEM_QUANTITY),
      },
    ];
  }

  return items.map((item) =>
    item.id === itemId
      ? {
          ...item,
          quantity: Math.min(item.quantity + quantity, availableStock, MAX_BAG_ITEM_QUANTITY),
        }
      : item
  );
}

export function updateBagItemQuantity(
  items: readonly CartItem[],
  itemId: string,
  quantity: number
): CartItem[] {
  if (quantity <= 0) {
    return items.filter((item) => item.id !== itemId);
  }

  return items.map((item) => {
    if (item.id !== itemId) return item;
    const availableStock = getProductStock(item.product, item.colorId, item.size);
    return {
      ...item,
      quantity: Math.min(quantity, availableStock, MAX_BAG_ITEM_QUANTITY),
    };
  });
}

export function calculateBagSummary(items: readonly CartItem[]): {
  totalCount: number;
  subtotal: number;
} {
  let totalCount = 0;
  let subtotal = 0;
  for (const item of items) {
    totalCount += item.quantity;
    subtotal += item.product.price * item.quantity;
  }
  return { totalCount, subtotal };
}
