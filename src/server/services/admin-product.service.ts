import "server-only";

import { Prisma, Role } from "@prisma/client";

import { requireRole } from "@/server/auth/guards";
import { AppError } from "@/server/lib/errors";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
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
  await requireRole(Role.OWNER);
  const slug = slugify(input.name);
  if (!slug) throw new AppError("VALIDATION_ERROR", "Product name cannot produce a valid slug.");

  try {
    return await withTransaction(async (tx) => {
      const { collection, category } = await resolveReferences(input, tx);
      return createAdminProduct(input, slug, collection.id, category.id, tx);
    });
  } catch (error) {
    return mapDatabaseError(error);
  }
}

export async function updateProduct(
  productId: string,
  input: AdminProductInput
): Promise<AdminProductRecord> {
  await requireRole(Role.OWNER);
  if (input.id !== productId)
    throw new AppError("VALIDATION_ERROR", "Product ID does not match payload.");
  const slug = slugify(input.name);
  if (!slug) throw new AppError("VALIDATION_ERROR", "Product name cannot produce a valid slug.");

  try {
    return await withTransaction(async (tx) => {
      const existing = await findAdminProductById(productId, tx);
      if (!existing) throw new AppError("NOT_FOUND", "Product was not found.");
      const { collection, category } = await resolveReferences(input, tx);
      return updateAdminProduct(productId, input, slug, collection.id, category.id, tx);
    });
  } catch (error) {
    return mapDatabaseError(error);
  }
}

export async function archiveProduct(productId: string): Promise<AdminProductRecord> {
  await requireRole(Role.OWNER);
  try {
    return await withTransaction(async (tx) => {
      const existing = await findAdminProductById(productId, tx);
      if (!existing) throw new AppError("NOT_FOUND", "Product was not found.");
      return archiveAdminProduct(productId, tx);
    });
  } catch (error) {
    return mapDatabaseError(error);
  }
}
