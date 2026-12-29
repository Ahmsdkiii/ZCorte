import "server-only";

import { ProductStatus } from "@prisma/client";
import { z } from "zod";

import { requireUser } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { cartRepository } from "@/server/repositories/cart.repository";
import {
  addToCartSchema,
  mergeGuestCartSchema,
  removeCartItemSchema,
  updateCartItemSchema,
  type AddToCartInput,
  type MergeGuestCartInput,
  type RemoveCartItemInput,
  type UpdateCartItemInput,
} from "@/validators/cart";

const MAX_CART_ITEM_QUANTITY = 10;

type DbCartWithItems = Awaited<ReturnType<typeof cartRepository.findCartWithItems>>;
type DbCartItemRow = NonNullable<DbCartWithItems>["items"][number];

export interface CartItemDTO {
  itemId: string;
  variantId: string;
  productSlug: string;
  productName: string;
  colorName: string;
  size: string | null;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stock: number;
  isAvailable: boolean;
}

export interface CartDTO {
  items: CartItemDTO[];
  subtotal: number;
  itemCount: number;
}

export type MergeCartSkipReason = "VARIANT_NOT_FOUND" | "PRODUCT_INACTIVE" | "OUT_OF_STOCK";

export interface MergeCartSkippedItemDTO {
  variantId: string;
  reason: MergeCartSkipReason;
}

export interface MergeGuestCartResultDTO {
  cart: CartDTO;
  skipped: MergeCartSkippedItemDTO[];
}

function parseWithSchema<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  const flattened = parsed.error.flatten().fieldErrors;
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }
  const message = parsed.error.issues[0]?.message ?? "Invalid input.";
  throw new AppError("VALIDATION_ERROR", message, {
    ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
  });
}

function mapCartItemToDto(item: DbCartItemRow): CartItemDTO {
  const { variant } = item;
  const { product, color } = variant;
  const unitPrice = product.price;
  const isAvailable = product.status === ProductStatus.ACTIVE && variant.stock >= item.quantity;
  return {
    itemId: item.id,
    variantId: variant.id,
    productSlug: product.slug,
    productName: product.name,
    colorName: color.name,
    size: variant.size,
    imageUrl: color.images[0]?.url ?? null,
    unitPrice,
    quantity: item.quantity,
    lineTotal: unitPrice * item.quantity,
    stock: variant.stock,
    isAvailable,
  };
}

function mapCartToDto(cart: DbCartWithItems): CartDTO {
  if (!cart) {
    return { items: [], subtotal: 0, itemCount: 0 };
  }
  const items = cart.items.map(mapCartItemToDto);
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  return { items, subtotal, itemCount };
}

function assertItemLimitAndStock(quantity: number, stock: number): void {
  if (quantity > MAX_CART_ITEM_QUANTITY) {
    const message = `Maximum quantity per item is ${MAX_CART_ITEM_QUANTITY}.`;
    throw new AppError("VALIDATION_ERROR", message, {
      fieldErrors: { quantity: [message] },
    });
  }
  if (quantity > stock) {
    throw new AppError("OUT_OF_STOCK", "Requested quantity exceeds available stock.");
  }
}

async function mergeSingleGuestItem(
  cartId: string,
  row: AddToCartInput,
  quantityByVariant: Map<string, number>,
  skipped: MergeCartSkippedItemDTO[],
  tx: TransactionClient
): Promise<void> {
  const variant = await cartRepository.findVariantForCart(row.variantId, tx);
  if (!variant) {
    skipped.push({ variantId: row.variantId, reason: "VARIANT_NOT_FOUND" });
    return;
  }
  if (variant.product.status !== ProductStatus.ACTIVE) {
    skipped.push({ variantId: row.variantId, reason: "PRODUCT_INACTIVE" });
    return;
  }
  if (variant.stock <= 0) {
    skipped.push({ variantId: row.variantId, reason: "OUT_OF_STOCK" });
    return;
  }
  const currentQuantity = quantityByVariant.get(row.variantId) ?? 0;
  const clampedQuantity = Math.min(
    currentQuantity + row.quantity,
    MAX_CART_ITEM_QUANTITY,
    variant.stock
  );
  quantityByVariant.set(row.variantId, clampedQuantity);
  if (clampedQuantity !== currentQuantity) {
    await cartRepository.upsertItem(cartId, row.variantId, clampedQuantity, tx);
  }
}

export const cartService = {
  async getCart(): Promise<CartDTO> {
    const { userId } = await requireUser();
    let cart = await cartRepository.findCartWithItems(userId);
    if (!cart) {
      await cartRepository.getOrCreateCartByUserId(userId);
      cart = await cartRepository.findCartWithItems(userId);
    }
    return mapCartToDto(cart);
  },

  async addItem(input: AddToCartInput): Promise<CartDTO> {
    const { userId } = await requireUser();
    const { variantId, quantity } = parseWithSchema(addToCartSchema, input);

    return withTransaction(async (tx) => {
      const variant = await cartRepository.findVariantForCart(variantId, tx);
      if (!variant || variant.product.status !== ProductStatus.ACTIVE) {
        throw new AppError("NOT_FOUND", "Product variant not found.");
      }

      const cart = await cartRepository.getOrCreateCartByUserId(userId, tx);
      const existingCart = await cartRepository.findCartWithItems(userId, tx);
      const existingItem = existingCart?.items.find((item) => item.variantId === variant.id);
      const nextQuantity = (existingItem?.quantity ?? 0) + quantity;

      assertItemLimitAndStock(nextQuantity, variant.stock);
      await cartRepository.upsertItem(cart.id, variant.id, nextQuantity, tx);

      const updatedCart = await cartRepository.findCartWithItems(userId, tx);
      return mapCartToDto(updatedCart);
    });
  },

  async updateItem(input: UpdateCartItemInput): Promise<CartDTO> {
    const { userId } = await requireUser();
    const { itemId, quantity } = parseWithSchema(updateCartItemSchema, input);

    return withTransaction(async (tx) => {
      const existing = await cartRepository.findItemById(itemId, tx);
      if (!existing || existing.cart.userId !== userId) {
        throw new AppError("NOT_FOUND", "Cart item not found.");
      }

      const variant = await cartRepository.findVariantForCart(existing.variantId, tx);
      if (!variant || variant.product.status !== ProductStatus.ACTIVE) {
        throw new AppError("NOT_FOUND", "Product variant not found.");
      }

      assertItemLimitAndStock(quantity, variant.stock);
      await cartRepository.updateItemQuantity(existing.id, quantity, tx);

      const updatedCart = await cartRepository.findCartWithItems(userId, tx);
      return mapCartToDto(updatedCart);
    });
  },

  async removeItem(input: RemoveCartItemInput): Promise<CartDTO> {
    const { userId } = await requireUser();
    const { itemId } = parseWithSchema(removeCartItemSchema, input);

    return withTransaction(async (tx) => {
      const existing = await cartRepository.findItemById(itemId, tx);
      if (existing && existing.cart.userId !== userId) {
        throw new AppError("NOT_FOUND", "Cart item not found.");
      }
      if (existing) {
        await cartRepository.deleteItem(existing.id, tx);
      }
      const updatedCart = await cartRepository.findCartWithItems(userId, tx);
      return mapCartToDto(updatedCart);
    });
  },

  async mergeGuestCart(input: MergeGuestCartInput): Promise<MergeGuestCartResultDTO> {
    const { userId } = await requireUser();
    const { items } = parseWithSchema(mergeGuestCartSchema, input);

    return withTransaction(async (tx) => {
      const cart = await cartRepository.getOrCreateCartByUserId(userId, tx);
      const existingCart = await cartRepository.findCartWithItems(userId, tx);
      const quantityByVariant = new Map(
        (existingCart?.items ?? []).map((item) => [item.variantId, item.quantity])
      );
      const skipped: MergeCartSkippedItemDTO[] = [];

      for (const row of items) {
        await mergeSingleGuestItem(cart.id, row, quantityByVariant, skipped, tx);
      }

      const updatedCart = await cartRepository.findCartWithItems(userId, tx);
      return { cart: mapCartToDto(updatedCart), skipped };
    });
  },
};
