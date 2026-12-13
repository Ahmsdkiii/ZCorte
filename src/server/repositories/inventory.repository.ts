import "server-only";

import { InventoryMovementType, Prisma } from "@prisma/client";

import type { TransactionClient } from "@/server/db/transaction";

export const inventoryRepository = {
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
