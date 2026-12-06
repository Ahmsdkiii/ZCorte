import "server-only";

import { Prisma, PrismaClient, ProductStatus } from "@prisma/client";

import type { DbProductRecord, ProductSortOption } from "@/models/types/product";
import { prisma } from "@/server/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface FindCatalogProductsParams {
  collectionSlug?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  color?: string;
  searchQuery?: string;
  sort: ProductSortOption;
  page: number;
  pageSize: number;
}

const PRODUCT_DETAIL_SELECT = {
  id: true,
  slug: true,
  name: true,
  price: true,
  description: true,
  featured: true,
  fit: true,
  material: true,
  specifications: true,
  collection: { select: { slug: true } },
  category: { select: { slug: true } },
  colors: {
    orderBy: { id: "asc" as const },
    select: {
      id: true,
      name: true,
      swatchHex: true,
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
  relationsFrom: {
    where: { targetProduct: { status: ProductStatus.ACTIVE } },
    orderBy: { sortOrder: "asc" as const },
    select: {
      sortOrder: true,
      targetProduct: { select: { slug: true, status: true } },
    },
  },
} satisfies Prisma.ProductSelect;

const ACTIVE_PRODUCT_BASE: Prisma.ProductWhereInput = {
  status: ProductStatus.ACTIVE,
  collection: { isActive: true },
};

function buildSearchOrFilters(query: string): Prisma.ProductWhereInput[] {
  return [
    { name: { contains: query, mode: "insensitive" } },
    { description: { contains: query, mode: "insensitive" } },
    { category: { name: { contains: query, mode: "insensitive" } } },
    { collection: { name: { contains: query, mode: "insensitive" } } },
    { colors: { some: { name: { contains: query, mode: "insensitive" } } } },
  ];
}

function buildColorFilter(color: string): Prisma.ProductWhereInput {
  const spaced = color.replace(/-/g, " ");
  if (spaced === color) {
    return { colors: { some: { name: { equals: color, mode: "insensitive" } } } };
  }
  return {
    colors: {
      some: {
        OR: [
          { name: { equals: color, mode: "insensitive" } },
          { name: { equals: spaced, mode: "insensitive" } },
        ],
      },
    },
  };
}

function buildCatalogWhere(params: FindCatalogProductsParams): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    status: ProductStatus.ACTIVE,
    collection: {
      isActive: true,
      ...(params.collectionSlug ? { slug: params.collectionSlug } : {}),
    },
    ...(params.categorySlug ? { category: { slug: params.categorySlug } } : {}),
    ...(params.size ? { variants: { some: { size: params.size, stock: { gt: 0 } } } } : {}),
    ...(params.color ? buildColorFilter(params.color) : {}),
  };
  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    where.price = {
      ...(params.minPrice !== undefined ? { gte: params.minPrice } : {}),
      ...(params.maxPrice !== undefined ? { lte: params.maxPrice } : {}),
    };
  }
  if (params.searchQuery) {
    where.OR = buildSearchOrFilters(params.searchQuery);
  }
  return where;
}

function buildCatalogOrderBy(sort: ProductSortOption): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ price: "asc" }, { id: "asc" }];
    case "price-desc":
      return [{ price: "desc" }, { id: "asc" }];
    case "name-asc":
      return [{ name: "asc" }, { id: "asc" }];
    case "featured":
    default:
      return [{ featured: "desc" }, { createdAt: "desc" }, { id: "asc" }];
  }
}

export const productRepository = {
  async findCatalogProducts(
    params: FindCatalogProductsParams,
    client: DbClient = prisma
  ): Promise<{ items: DbProductRecord[]; totalCount: number }> {
    const where = buildCatalogWhere(params);
    const orderBy = buildCatalogOrderBy(params.sort);
    const skip = (params.page - 1) * params.pageSize;

    const [items, totalCount] = await Promise.all([
      client.product.findMany({
        where,
        orderBy,
        skip,
        take: params.pageSize,
        select: PRODUCT_DETAIL_SELECT,
      }),
      client.product.count({ where }),
    ]);

    return { items, totalCount };
  },

  async findFeaturedProducts(limit: number, client: DbClient = prisma): Promise<DbProductRecord[]> {
    return client.product.findMany({
      where: { ...ACTIVE_PRODUCT_BASE, featured: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: limit,
      select: PRODUCT_DETAIL_SELECT,
    });
  },

  async findPublishedBySlug(
    slug: string,
    client: DbClient = prisma
  ): Promise<DbProductRecord | null> {
    return client.product.findFirst({
      where: { ...ACTIVE_PRODUCT_BASE, slug },
      select: PRODUCT_DETAIL_SELECT,
    });
  },

  async findPublishedBySlugs(
    slugs: string[],
    client: DbClient = prisma
  ): Promise<DbProductRecord[]> {
    if (slugs.length === 0) return [];
    return client.product.findMany({
      where: { ...ACTIVE_PRODUCT_BASE, slug: { in: slugs } },
      select: PRODUCT_DETAIL_SELECT,
    });
  },

  async findActiveSlugs(
    client: DbClient = prisma
  ): Promise<Array<{ slug: string; updatedAt: Date }>> {
    return client.product.findMany({
      where: ACTIVE_PRODUCT_BASE,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: { slug: true, updatedAt: true },
    });
  },

  async searchActiveProducts(query: string, limit: number, client: DbClient = prisma) {
    return client.product.findMany({
      where: {
        ...ACTIVE_PRODUCT_BASE,
        OR: buildSearchOrFilters(query),
      },
      orderBy: [{ featured: "desc" }, { name: "asc" }, { id: "asc" }],
      take: limit,
      select: {
        id: true,
        slug: true,
        name: true,
        price: true,
        collection: { select: { name: true } },
        category: { select: { name: true } },
        colors: {
          take: 1,
          orderBy: { id: "asc" },
          select: {
            images: {
              take: 1,
              orderBy: { sortOrder: "asc" },
              select: { url: true },
            },
          },
        },
      },
    });
  },

  async findCatalogFilterOptions(client: DbClient = prisma) {
    const [collections, categories, variantSizes, colors, priceAgg] = await Promise.all([
      client.collection.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { slug: true, name: true, accentColor: true },
      }),
      client.category.findMany({
        where: { products: { some: ACTIVE_PRODUCT_BASE } },
        orderBy: { name: "asc" },
        select: { slug: true, name: true },
      }),
      client.productVariant.findMany({
        where: { product: ACTIVE_PRODUCT_BASE, size: { not: null }, stock: { gt: 0 } },
        distinct: ["size"],
        select: { size: true },
      }),
      client.productColor.findMany({
        where: { product: ACTIVE_PRODUCT_BASE },
        orderBy: { name: "asc" },
        select: { name: true, swatchHex: true },
      }),
      client.product.aggregate({
        where: ACTIVE_PRODUCT_BASE,
        _min: { price: true },
        _max: { price: true },
      }),
    ]);
    return {
      collections,
      categories,
      sizes: variantSizes
        .map((row) => row.size)
        .filter((size): size is string => typeof size === "string"),
      colors,
      minPrice: priceAgg._min.price,
      maxPrice: priceAgg._max.price,
    };
  },
};
