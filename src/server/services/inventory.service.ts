import "server-only";

import { InventoryMovementType, Role } from "@prisma/client";

import { requireRole } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import type {
  AdminInventoryDataDTO,
  InventoryLowStockDTO,
  InventoryMovementDTO,
  InventoryVariantDTO,
} from "@/models/types/admin-ops";
import { AppError } from "@/server/lib/errors";
import { inventoryRepository } from "@/server/repositories/inventory.repository";
import type {
  InventoryMovementRecord,
  InventoryVariantRecord,
  LowStockQueryOptions,
  LowStockRecord,
} from "@/server/repositories/inventory.repository";
import type { InventoryAdjustmentInput } from "@/validators/admin-inventory.schema";

export interface OrderInventoryChange {
  variantId: string;
  orderId: string;
  actorUserId: string | null;
  quantity: number;
  reason: string;
}

function assertPositiveQuantity(quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new AppError("VALIDATION_ERROR", "Inventory quantity must be a positive integer.");
  }
}

function mapVariant(record: InventoryVariantRecord): InventoryVariantDTO {
  return {
    id: record.id,
    sku: record.sku,
    productName: record.product.name,
    productSlug: record.product.slug,
    colorName: record.color.name,
    size: record.size,
    stock: record.stock,
    lowStockThreshold: record.lowStockThreshold,
  };
}

function mapLowStock(record: LowStockRecord): InventoryLowStockDTO {
  return {
    id: record.id,
    sku: record.sku,
    productName: record.productName,
    productSlug: record.productSlug,
    categoryName: record.categoryName,
    colorName: record.colorName,
    size: record.size,
    stock: record.stock,
    lowStockThreshold: record.lowStockThreshold,
  };
}

function mapMovement(record: InventoryMovementRecord): InventoryMovementDTO {
  return {
    id: record.id,
    sku: record.variant.sku,
    productName: record.variant.product.name,
    type: record.type,
    delta: record.delta,
    reason: record.reason,
    actorName: record.actor?.name || record.actor?.email || "System",
    createdAt: record.createdAt.toISOString(),
  };
}

async function findLowStock(options: LowStockQueryOptions): Promise<InventoryLowStockDTO[]> {
  const rows = await inventoryRepository.listLowVariants(options);
  return rows.map(mapLowStock);
}

async function adjustManualStock(input: InventoryAdjustmentInput, actorUserId: string) {
  return withTransaction(async (tx) => {
    const variant = await inventoryRepository.findVariantForAdjustment(input.variantId, tx);
    if (!variant) throw new AppError("NOT_FOUND", "Product variant was not found.");

    const updated = await inventoryRepository.updateStockIfExpected(input, tx);
    if (updated.count !== 1) {
      const current = await inventoryRepository.variantExists(input.variantId, tx);
      if (!current) throw new AppError("NOT_FOUND", "Product variant was not found.");
      throw new AppError(
        "CONFLICT",
        "Stock changed since this form was opened. Reload inventory before retrying."
      );
    }

    const delta = input.newStock - input.expectedStock;
    if (delta !== 0) {
      await inventoryRepository.createAdjustmentMovement(
        { variantId: input.variantId, actorUserId, delta, reason: input.reason },
        tx
      );
    }
    await inventoryRepository.createAdjustmentAudit(
      {
        actorUserId,
        sku: variant.sku,
        previousStock: input.expectedStock,
        newStock: input.newStock,
        delta,
        lowStockThreshold: input.lowStockThreshold,
        reason: input.reason,
      },
      tx
    );
    return {
      variantId: input.variantId,
      stock: input.newStock,
      lowStockThreshold: input.lowStockThreshold,
    };
  });
}

export const inventoryService = {
  async getAdminData(): Promise<AdminInventoryDataDTO> {
    await requireRole(Role.OWNER);
    const [variants, lowStockVariants, movements] = await Promise.all([
      inventoryRepository.listVariants(),
      findLowStock({ activeOnly: false }),
      inventoryRepository.listRecentMovements(),
    ]);
    return {
      variants: variants.map(mapVariant),
      lowStockVariants: lowStockVariants.map(
        ({ categoryName: _categoryName, ...variant }) => variant
      ),
      movements: movements.map(mapMovement),
    };
  },

  async adjustStock(input: InventoryAdjustmentInput) {
    const owner = await requireRole(Role.OWNER);
    return adjustManualStock(input, owner.userId);
  },

  async listLow(options: { activeOnly?: boolean; limit?: number } = {}) {
    await requireRole(Role.OWNER);
    if (
      options.limit !== undefined &&
      (!Number.isSafeInteger(options.limit) || options.limit < 1)
    ) {
      throw new AppError("VALIDATION_ERROR", "Low-stock limit must be a positive integer.");
    }
    return findLowStock({
      activeOnly: options.activeOnly ?? false,
      ...(options.limit !== undefined ? { limit: options.limit } : {}),
    });
  },

  async reserve(tx: TransactionClient, change: OrderInventoryChange): Promise<void> {
    assertPositiveQuantity(change.quantity);
    const updated = await inventoryRepository.reserveStock(change.variantId, change.quantity, tx);
    if (updated.count !== 1) {
      throw new AppError("OUT_OF_STOCK", "Requested quantity exceeds available stock.");
    }

    await inventoryRepository.createMovement(
      {
        variantId: change.variantId,
        orderId: change.orderId,
        actorUserId: change.actorUserId,
        type: InventoryMovementType.RESERVE,
        delta: -change.quantity,
        reason: change.reason,
      },
      tx
    );
  },

  async release(tx: TransactionClient, change: OrderInventoryChange): Promise<void> {
    assertPositiveQuantity(change.quantity);
    const updated = await inventoryRepository.releaseStock(change.variantId, change.quantity, tx);
    if (updated.count !== 1) {
      throw new AppError("NOT_FOUND", "Product variant not found.");
    }

    await inventoryRepository.createMovement(
      {
        variantId: change.variantId,
        orderId: change.orderId,
        actorUserId: change.actorUserId,
        type: InventoryMovementType.RELEASE,
        delta: change.quantity,
        reason: change.reason,
      },
      tx
    );
  },
};
