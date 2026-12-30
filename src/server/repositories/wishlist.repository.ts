import "server-only";

import { Prisma, ProductStatus } from "@prisma/client";
import type { DbProductRecord } from "@/models/types/product";
import { prisma } from "@/server/db/prisma";

const WISHLIST_PRODUCT_SELECT = {
  id: true,
  slug: true,
  name: true,
  price: true,
  status: true,
  description: true,
  featured: true,
  fit: true,
  material: true,
  specifications: true,
  styleTags: true,
  collection: { select: { slug: true } },
  category: { select: { slug: true } },
  colors: {
    orderBy: { id: "asc" as const },
    select: {
      id: true,
      name: true,
      swatchHex: true,
      family: true,
      images: {
        orderBy: { sortOrder: "asc" as const },
        select: { url: true, view: true, sortOrder: true },
      },
      variants: {
        orderBy: { id: "asc" as const },
        select: { id: true, size: true, stock: true },
      },
    },
  },
} satisfies Prisma.ProductSelect;

export interface WishlistRecordWithProduct {
  id: string;
  productId: string;
  createdAt: Date;
  product: DbProductRecord & { status: ProductStatus };
}

export async function findWishlistProductIdsByUser(userId: string): Promise<string[]> {
  const rows = await prisma.wishlistItem.findMany({
    where: {
      userId,
      product: { status: ProductStatus.ACTIVE },
    },
    select: { productId: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => row.productId);
}

export async function findWishlistItemsByUser(
  userId: string
): Promise<WishlistRecordWithProduct[]> {
  const rows = await prisma.wishlistItem.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      productId: true,
      createdAt: true,
      product: { select: WISHLIST_PRODUCT_SELECT },
    },
  });
  return rows;
}

export async function findActiveProductId(productId: string): Promise<string | null> {
  const product = await prisma.product.findFirst({
    where: { id: productId, status: ProductStatus.ACTIVE },
    select: { id: true },
  });
  return product?.id ?? null;
}

export async function findWishlistItem(userId: string, productId: string) {
  return prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId, productId } },
    select: { id: true },
  });
}

export async function createWishlistItem(userId: string, productId: string) {
  return prisma.wishlistItem.create({
    data: { userId, productId },
    select: { id: true, productId: true },
  });
}

export async function deleteWishlistItem(userId: string, productId: string) {
  return prisma.wishlistItem.deleteMany({
    where: { userId, productId },
  });
}
