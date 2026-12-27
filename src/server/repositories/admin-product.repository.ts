import "server-only";

import { Prisma, ProductStatus } from "@prisma/client";

import type { AdminProductInput } from "@/validators/admin-product.schema";
import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";

export type AdminProductDbClient = typeof prisma | TransactionClient;

const ADMIN_PRODUCT_SELECT = {
  id: true,
  slug: true,
  name: true,
  price: true,
  description: true,
  status: true,
  featured: true,
  fit: true,
  material: true,
  styleTags: true,
  specifications: true,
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
        select: { id: true, url: true, view: true, altText: true, sortOrder: true },
      },
      variants: {
        orderBy: { id: "asc" as const },
        select: {
          id: true,
          size: true,
          sku: true,
          stock: true,
          lowStockThreshold: true,
        },
      },
    },
  },
} satisfies Prisma.ProductSelect;

export type AdminProductRecord = Prisma.ProductGetPayload<{
  select: typeof ADMIN_PRODUCT_SELECT;
}>;

export async function findAdminProductById(
  id: string,
  client: AdminProductDbClient = prisma
): Promise<AdminProductRecord | null> {
  return client.product.findUnique({ where: { id }, select: ADMIN_PRODUCT_SELECT });
}

export async function findCollectionAndCategory(
  collectionSlug: string,
  categorySlug: string,
  client: AdminProductDbClient
) {
  const [collection, category] = await Promise.all([
    client.collection.findUnique({ where: { slug: collectionSlug }, select: { id: true } }),
    client.category.findUnique({ where: { slug: categorySlug }, select: { id: true } }),
  ]);
  return { collection, category };
}

function productData(
  input: AdminProductInput,
  slug: string,
  collectionId: string,
  categoryId: string
) {
  return {
    slug,
    name: input.name,
    price: input.price,
    description: input.description,
    status: input.status,
    featured: input.featured,
    fit: input.fit,
    material: input.material,
    styleTags: input.styleTags,
    specifications: input.specifications,
    collectionId,
    categoryId,
  } satisfies Prisma.ProductUncheckedCreateInput;
}

async function createChildren(
  productId: string,
  colors: AdminProductInput["colors"],
  client: AdminProductDbClient
): Promise<void> {
  for (const color of colors) {
    const createdColor = await client.productColor.create({
      data: {
        productId,
        name: color.name,
        swatchHex: color.swatchHex,
        family: color.family,
      },
    });
    await client.productImage.createMany({
      data: color.images.map((image) => ({ ...image, colorId: createdColor.id })),
    });
    await client.productVariant.createMany({
      data: color.variants.map((variant) => ({ ...variant, productId, colorId: createdColor.id })),
    });
  }
}

export async function createAdminProduct(
  input: AdminProductInput,
  slug: string,
  collectionId: string,
  categoryId: string,
  client: TransactionClient
): Promise<AdminProductRecord> {
  const product = await client.product.create({
    data: productData(input, slug, collectionId, categoryId),
  });
  await createChildren(product.id, input.colors, client);
  return findAdminProductById(product.id, client) as Promise<AdminProductRecord>;
}

async function assertChildOwnership(
  productId: string,
  input: AdminProductInput,
  client: TransactionClient
) {
  const colorIds = input.colors.flatMap((color) => (color.id ? [color.id] : []));
  const variantIds = input.colors.flatMap((color) =>
    color.variants.flatMap((variant) => (variant.id ? [variant.id] : []))
  );
  if (colorIds.length > 0) {
    const count = await client.productColor.count({ where: { id: { in: colorIds }, productId } });
    if (count !== colorIds.length)
      throw new Prisma.PrismaClientKnownRequestError("Child color does not belong to product.", {
        code: "P2025",
        clientVersion: "6.19.0",
      });
  }
  if (variantIds.length > 0) {
    const count = await client.productVariant.count({
      where: { id: { in: variantIds }, productId },
    });
    if (count !== variantIds.length)
      throw new Prisma.PrismaClientKnownRequestError("Child variant does not belong to product.", {
        code: "P2025",
        clientVersion: "6.19.0",
      });
  }
}

export async function updateAdminProduct(
  productId: string,
  input: AdminProductInput,
  slug: string,
  collectionId: string,
  categoryId: string,
  client: TransactionClient
): Promise<AdminProductRecord> {
  const existing = await client.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!existing)
    throw new Prisma.PrismaClientKnownRequestError("Product not found.", {
      code: "P2025",
      clientVersion: "6.19.0",
    });

  await assertChildOwnership(productId, input, client);
  await client.product.update({
    where: { id: productId },
    data: productData(input, slug, collectionId, categoryId),
  });

  const retainedColorIds: string[] = [];
  const retainedVariantIds: string[] = [];
  for (const color of input.colors) {
    const savedColor = color.id
      ? await client.productColor.update({
          where: { id: color.id },
          data: { name: color.name, swatchHex: color.swatchHex, family: color.family },
        })
      : await client.productColor.create({
          data: { productId, name: color.name, swatchHex: color.swatchHex, family: color.family },
        });
    retainedColorIds.push(savedColor.id);
    await client.productImage.deleteMany({ where: { colorId: savedColor.id } });
    await client.productImage.createMany({
      data: color.images.map((image) => ({ ...image, colorId: savedColor.id })),
    });

    for (const variant of color.variants) {
      const savedVariant = variant.id
        ? await client.productVariant.update({
            where: { id: variant.id },
            data: {
              size: variant.size,
              sku: variant.sku,
              stock: variant.stock,
              lowStockThreshold: variant.lowStockThreshold,
            },
          })
        : await client.productVariant.create({
            data: { ...variant, productId, colorId: savedColor.id },
          });
      retainedVariantIds.push(savedVariant.id);
    }
  }

  await client.productVariant.deleteMany({
    where: {
      productId,
      ...(retainedVariantIds.length > 0 ? { id: { notIn: retainedVariantIds } } : {}),
      cartItems: { none: {} },
      orderItems: { none: {} },
      inventoryMovements: { none: {} },
    },
  });
  await client.productColor.deleteMany({
    where: {
      productId,
      ...(retainedColorIds.length > 0 ? { id: { notIn: retainedColorIds } } : {}),
      variants: { none: {} },
    },
  });

  return findAdminProductById(productId, client) as Promise<AdminProductRecord>;
}

export async function archiveAdminProduct(
  productId: string,
  client: TransactionClient
): Promise<AdminProductRecord> {
  const updated = await client.product.update({
    where: { id: productId },
    data: { status: ProductStatus.ARCHIVED, featured: false },
    select: { id: true },
  });
  return findAdminProductById(updated.id, client) as Promise<AdminProductRecord>;
}
