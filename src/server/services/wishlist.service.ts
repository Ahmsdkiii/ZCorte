import "server-only";

import { ProductStatus } from "@prisma/client";
import { mapDbProductToDomain } from "@/models/mappers/dbProduct.mapper";
import type { WishlistItemDTO, WishlistToggleResult } from "@/models/types/wishlist";
import { AppError } from "@/server/lib/errors";
import {
  createWishlistItem,
  deleteWishlistItem,
  findActiveProductId,
  findWishlistItem,
  findWishlistItemsByUser,
  findWishlistProductIdsByUser,
} from "@/server/repositories/wishlist.repository";

export async function listWishlistProductIds(userId: string): Promise<string[]> {
  return findWishlistProductIdsByUser(userId);
}

export async function listWishlistItems(userId: string): Promise<WishlistItemDTO[]> {
  const rows = await findWishlistItemsByUser(userId);
  return rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    createdAt: row.createdAt.toISOString(),
    isAvailable: row.product.status === ProductStatus.ACTIVE,
    product: mapDbProductToDomain(row.product),
  }));
}

export async function toggleWishlistForUser(
  userId: string,
  productId: string
): Promise<WishlistToggleResult> {
  const existing = await findWishlistItem(userId, productId);
  if (existing) {
    await deleteWishlistItem(userId, productId);
    return { wishlisted: false, productId };
  }

  const validProductId = await findActiveProductId(productId);
  if (!validProductId) {
    throw new AppError("NOT_FOUND", "Product not found or unavailable.");
  }

  await createWishlistItem(userId, validProductId);
  return { wishlisted: true, productId: validProductId };
}

export async function removeWishlistForUser(userId: string, productId: string): Promise<void> {
  await deleteWishlistItem(userId, productId);
}
