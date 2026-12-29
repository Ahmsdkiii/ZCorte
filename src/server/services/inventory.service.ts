import "server-only";

import { InventoryMovementType } from "@prisma/client";

import type { TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { inventoryRepository } from "@/server/repositories/inventory.repository";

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

export const inventoryService = {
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
