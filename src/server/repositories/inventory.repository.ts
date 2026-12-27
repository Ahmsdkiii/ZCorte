import "server-only";

import { AuditChannel, InventoryMovementType, Prisma } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";

const INVENTORY_VARIANT_SELECT = {
  id: true,
  sku: true,
  size: true,
  stock: true,
  lowStockThreshold: true,
  product: { select: { name: true, slug: true } },
  color: { select: { name: true } },
} satisfies Prisma.ProductVariantSelect;

const INVENTORY_MOVEMENT_SELECT = {
  id: true,
  type: true,
  delta: true,
  reason: true,
  createdAt: true,
  variant: { select: { sku: true, product: { select: { name: true } } } },
  actor: { select: { name: true, email: true } },
} satisfies Prisma.InventoryMovementSelect;

export type InventoryVariantRecord = Prisma.ProductVariantGetPayload<{
  select: typeof INVENTORY_VARIANT_SELECT;
}>;
export type InventoryMovementRecord = Prisma.InventoryMovementGetPayload<{
  select: typeof INVENTORY_MOVEMENT_SELECT;
}>;

export interface LowStockRecord {
  id: string;
  sku: string;
  productName: string;
  productSlug: string;
  categoryName: string;
  colorName: string;
  size: string | null;
  stock: number;
  lowStockThreshold: number;
}

export interface LowStockQueryOptions {
  activeOnly: boolean;
  limit?: number;
}

export const inventoryRepository = {
  async listVariants(): Promise<InventoryVariantRecord[]> {
    return prisma.productVariant.findMany({
      orderBy: [{ stock: "asc" }, { sku: "asc" }],
      select: INVENTORY_VARIANT_SELECT,
    });
  },

  async listRecentMovements(): Promise<InventoryMovementRecord[]> {
    return prisma.inventoryMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: INVENTORY_MOVEMENT_SELECT,
    });
  },

  async listLowVariants(options: LowStockQueryOptions): Promise<LowStockRecord[]> {
    const activeFilter = options.activeOnly ? Prisma.sql`AND p."status" = 'ACTIVE'` : Prisma.empty;
    const limit = options.limit === undefined ? Prisma.empty : Prisma.sql`LIMIT ${options.limit}`;
    return prisma.$queryRaw<LowStockRecord[]>(Prisma.sql`
      SELECT
        v."id",
        v."sku",
        p."name" AS "productName",
        p."slug" AS "productSlug",
        c."name" AS "categoryName",
        color."name" AS "colorName",
        v."size",
        v."stock",
        v."lowStockThreshold"
      FROM "product_variants" v
      JOIN "products" p ON p."id" = v."productId"
      JOIN "categories" c ON c."id" = p."categoryId"
      JOIN "product_colors" color ON color."id" = v."colorId"
      WHERE v."stock" <= v."lowStockThreshold"
      ${activeFilter}
      ORDER BY v."stock" ASC, v."sku" ASC
      ${limit}
    `);
  },

  async findVariantForAdjustment(variantId: string, tx: TransactionClient) {
    return tx.productVariant.findUnique({
      where: { id: variantId },
      select: { id: true, sku: true },
    });
  },

  async variantExists(variantId: string, tx: TransactionClient) {
    return tx.productVariant.findUnique({
      where: { id: variantId },
      select: { id: true },
    });
  },

  async updateStockIfExpected(
    input: {
      variantId: string;
      expectedStock: number;
      newStock: number;
      lowStockThreshold: number;
    },
    tx: TransactionClient
  ) {
    return tx.productVariant.updateMany({
      where: { id: input.variantId, stock: input.expectedStock },
      data: { stock: input.newStock, lowStockThreshold: input.lowStockThreshold },
    });
  },

  async createAdjustmentMovement(
    input: { variantId: string; actorUserId: string; delta: number; reason: string },
    tx: TransactionClient
  ) {
    return tx.inventoryMovement.create({
      data: { ...input, type: InventoryMovementType.ADJUSTMENT },
    });
  },

  async createAdjustmentAudit(
    input: {
      actorUserId: string;
      sku: string;
      previousStock: number;
      newStock: number;
      delta: number;
      lowStockThreshold: number;
      reason: string;
    },
    tx: TransactionClient
  ) {
    return tx.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        channel: AuditChannel.WEB,
        action: "INVENTORY_ADJUSTMENT",
        entity: input.sku,
        metadata: {
          previousStock: input.previousStock,
          newStock: input.newStock,
          delta: input.delta,
          lowStockThreshold: input.lowStockThreshold,
          reason: input.reason,
        },
      },
    });
  },

  async reserveStock(variantId: string, quantity: number, tx: TransactionClient) {
    return tx.productVariant.updateMany({
      where: { id: variantId, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
  },

  async releaseStock(variantId: string, quantity: number, tx: TransactionClient) {
    return tx.productVariant.updateMany({
      where: { id: variantId },
      data: { stock: { increment: quantity } },
    });
  },

  async createMovement(
    input: {
      variantId: string;
      orderId: string;
      actorUserId: string | null;
      type: InventoryMovementType;
      delta: number;
      reason: string;
    },
    tx: TransactionClient
  ) {
    const data = { ...input } satisfies Prisma.InventoryMovementUncheckedCreateInput;
    return tx.inventoryMovement.create({ data });
  },
};
