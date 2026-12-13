import "server-only";

import { Prisma, PrismaClient, ProductImageView } from "@prisma/client";

import { prisma } from "@/server/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const CART_SELECT = {
  id: true,
  userId: true,
  updatedAt: true,
} satisfies Prisma.CartSelect;

const CART_ITEM_SELECT = {
  id: true,
  cartId: true,
  variantId: true,
  quantity: true,
} satisfies Prisma.CartItemSelect;

const CART_WITH_ITEMS_SELECT = {
  id: true,
  userId: true,
  updatedAt: true,
  items: {
    orderBy: { id: "asc" as const },
    select: {
      id: true,
      cartId: true,
      variantId: true,
      quantity: true,
      variant: {
        select: {
          id: true,
          productId: true,
          colorId: true,
          size: true,
          sku: true,
          stock: true,
          product: {
            select: {
              id: true,
              slug: true,
              name: true,
              price: true,
              status: true,
            },
          },
          color: {
            select: {
              id: true,
              name: true,
              swatchHex: true,
              images: {
                where: { view: ProductImageView.FRONT },
                orderBy: { sortOrder: "asc" as const },
                take: 1,
                select: {
                  url: true,
                  altText: true,
                  view: true,
                  sortOrder: true,
                },
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CartSelect;

const CART_ITEM_WITH_OWNERSHIP_SELECT = {
  id: true,
  cartId: true,
  variantId: true,
  quantity: true,
  cart: {
    select: {
      userId: true,
    },
  },
} satisfies Prisma.CartItemSelect;

const VARIANT_FOR_CART_SELECT = {
  id: true,
  productId: true,
  colorId: true,
  size: true,
  sku: true,
  stock: true,
  product: {
    select: {
      id: true,
      slug: true,
      name: true,
      price: true,
      status: true,
    },
  },
} satisfies Prisma.ProductVariantSelect;

export const cartRepository = {
  async getOrCreateCartByUserId(userId: string, tx: DbClient = prisma) {
    return tx.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: CART_SELECT,
    });
  },

  async findCartWithItems(userId: string, tx: DbClient = prisma) {
    return tx.cart.findUnique({
      where: { userId },
      select: CART_WITH_ITEMS_SELECT,
    });
  },

  async findItemById(itemId: string, tx: DbClient = prisma) {
    return tx.cartItem.findUnique({
      where: { id: itemId },
      select: CART_ITEM_WITH_OWNERSHIP_SELECT,
    });
  },

  async findVariantForCart(variantId: string, tx: DbClient = prisma) {
    return tx.productVariant.findUnique({
      where: { id: variantId },
      select: VARIANT_FOR_CART_SELECT,
    });
  },

  async upsertItem(cartId: string, variantId: string, quantity: number, tx: DbClient = prisma) {
    return tx.cartItem.upsert({
      where: {
        cartId_variantId: { cartId, variantId },
      },
      create: { cartId, variantId, quantity },
      update: { quantity },
      select: CART_ITEM_SELECT,
    });
  },

  async updateItemQuantity(itemId: string, quantity: number, tx: DbClient = prisma) {
    return tx.cartItem.update({
      where: { id: itemId },
      data: { quantity },
      select: CART_ITEM_SELECT,
    });
  },

  async deleteItem(itemId: string, tx: DbClient = prisma) {
    return tx.cartItem.delete({
      where: { id: itemId },
      select: { id: true, cartId: true, variantId: true },
    });
  },

  async clearItemsByUserId(userId: string, tx: DbClient) {
    return tx.cartItem.deleteMany({
      where: { cart: { userId } },
    });
  },
};
