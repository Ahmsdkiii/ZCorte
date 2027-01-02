import type { CartItem } from "@/models/types/cart";

export interface GuestCartMergeItem {
  variantId: string;
  quantity: number;
}

const MAX_MERGE_QTY = 10;

function resolveVariantId(item: CartItem): string | null {
  const color = item.product?.colors?.find((candidate) => candidate.id === item.colorId);
  if (!color) return null;
  if (item.size) {
    return color.variantIdBySize?.[item.size] ?? null;
  }
  return color.variantIdOneSize ?? null;
}

export function extractGuestCartMergeItems(raw: unknown): GuestCartMergeItem[] {
  if (!Array.isArray(raw)) return [];

  const totals = new Map<string, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as CartItem;
    const variantId = resolveVariantId(item);
    const quantity = typeof item.quantity === "number" ? Math.floor(item.quantity) : 0;
    if (!variantId || quantity <= 0) continue;

    const merged = Math.min(MAX_MERGE_QTY, (totals.get(variantId) ?? 0) + quantity);
    totals.set(variantId, merged);
  }

  return [...totals.entries()].map(([variantId, quantity]) => ({ variantId, quantity }));
}
