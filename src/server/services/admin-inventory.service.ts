import "server-only";

import { InventoryMovementType, Role } from "@prisma/client";

import { requireRole } from "@/server/auth/guards";
import { withTransaction } from "@/server/db/transaction";
import { auditRepository } from "@/server/repositories/audit.repository";
import { AppError } from "@/server/lib/errors";

export const adminInventoryService = {
  async adjustVariantStock(input: {
    variantId: string;
    newStock: number;
    lowStockThreshold: number;
    reason: string;
  }): Promise<void> {
    const owner = await requireRole(Role.OWNER);
    await withTransaction(async (tx) => {
      const existing = await tx.productVariant.findUnique({
        where: { id: input.variantId },
        select: { id: true, sku: true, stock: true, lowStockThreshold: true },
      });
      if (!existing) throw new AppError("NOT_FOUND", "Product variant not found.");

      const delta = input.newStock - existing.stock;
      await tx.productVariant.update({
        where: { id: existing.id },
        data: { stock: input.newStock, lowStockThreshold: input.lowStockThreshold },
      });
      if (delta !== 0) {
        await tx.inventoryMovement.create({
          data: {
            variantId: existing.id,
            actorUserId: owner.userId,
            type: InventoryMovementType.ADJUSTMENT,
            delta,
            reason: input.reason,
          },
        });
      }
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "INVENTORY_ADJUSTMENT",
          entity: existing.sku,
          metadata: {
            previousStock: existing.stock,
            newStock: input.newStock,
            delta,
            lowStockThreshold: input.lowStockThreshold,
            reason: input.reason,
          },
        },
        tx
      );
    });
  },
};
