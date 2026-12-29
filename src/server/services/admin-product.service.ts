import "server-only";

import { Prisma, ProductStatus, Role } from "@prisma/client";

import { requireRole } from "@/server/auth/guards";
import { AppError } from "@/server/lib/errors";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { auditRepository } from "@/server/repositories/audit.repository";
import {
  archiveAdminProduct,
  createAdminProduct,
  findAdminProductById,
  findCollectionAndCategory,
  updateAdminProduct,
  type AdminProductRecord,
} from "@/server/repositories/admin-product.repository";
import type { AdminProductInput } from "@/validators/admin-product.schema";

function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function mapDatabaseError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      throw new AppError("CONFLICT", "Product slug or SKU is already in use.", { cause: error });
    }
    if (error.code === "P2025") {
      throw new AppError("NOT_FOUND", "Product was not found.", { cause: error });
    }
  }
  throw error;
}

async function resolveReferences(input: AdminProductInput, client: TransactionClient) {
  const references = await findCollectionAndCategory(
    input.collectionSlug,
    input.categorySlug,
    client
  );
  if (!references.collection) {
    throw new AppError("NOT_FOUND", "Collection was not found.");
  }
  if (!references.category) {
    throw new AppError("NOT_FOUND", "Category was not found.");
  }
  return { collection: references.collection, category: references.category };
}

export async function createProduct(input: AdminProductInput): Promise<AdminProductRecord> {
  const owner = await requireRole(Role.OWNER);
  const slug = slugify(input.name);
  if (!slug) throw new AppError("VALIDATION_ERROR", "Product name cannot produce a valid slug.");

  try {
    return await withTransaction(async (tx) => {
      const { collection, category } = await resolveReferences(input, tx);
      const product = await createAdminProduct(input, slug, collection.id, category.id, tx);
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "PRODUCT_CREATED",
          entity: product.id,
          metadata: { slug: product.slug, name: product.name },
        },
        tx
      );
      return product;
    });
  } catch (error) {
    return mapDatabaseError(error);
  }
}

export async function updateProduct(
  productId: string,
  input: AdminProductInput
): Promise<AdminProductRecord> {
  const owner = await requireRole(Role.OWNER);
  if (input.id !== productId)
    throw new AppError("VALIDATION_ERROR", "Product ID does not match payload.");
  const slug = slugify(input.name);
  if (!slug) throw new AppError("VALIDATION_ERROR", "Product name cannot produce a valid slug.");

  try {
    return await withTransaction(async (tx) => {
      const existing = await findAdminProductById(productId, tx);
      if (!existing) throw new AppError("NOT_FOUND", "Product was not found.");
      const { collection, category } = await resolveReferences(input, tx);
      const product = await updateAdminProduct(
        productId,
        input,
        slug,
        collection.id,
        category.id,
        tx
      );
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "PRODUCT_UPDATED",
          entity: product.id,
          metadata: { slug: product.slug, name: product.name },
        },
        tx
      );
      return product;
    });
  } catch (error) {
    return mapDatabaseError(error);
  }
}

export async function updateProductStatus(productId: string, status: ProductStatus): Promise<void> {
  const owner = await requireRole(Role.OWNER);
  await withTransaction(async (tx) => {
    const product = await findAdminProductById(productId, tx);
    if (!product) throw new AppError("NOT_FOUND", "Product was not found.");
    await tx.product.update({ where: { id: productId }, data: { status } });
    await auditRepository.createWebLog(
      {
        actorUserId: owner.userId,
        action: "PRODUCT_STATUS_UPDATED",
        entity: product.id,
        metadata: { fromStatus: product.status, toStatus: status, slug: product.slug },
      },
      tx
    );
  });
}

export async function archiveProduct(productId: string): Promise<AdminProductRecord> {
  const owner = await requireRole(Role.OWNER);
  try {
    return await withTransaction(async (tx) => {
      const existing = await findAdminProductById(productId, tx);
      if (!existing) throw new AppError("NOT_FOUND", "Product was not found.");
      const product = await archiveAdminProduct(productId, tx);
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "PRODUCT_ARCHIVED",
          entity: product.id,
          metadata: { slug: product.slug, name: product.name },
        },
        tx
      );
      return product;
    });
  } catch (error) {
    return mapDatabaseError(error);
  }
}
