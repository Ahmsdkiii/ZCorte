"use server";

import { revalidatePath } from "next/cache";
import { AuditChannel, InventoryMovementType, Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import type { AdminInventoryDataDTO, InventoryMovementDTO } from "@/models/types/admin-ops";

const adjustStockSchema = z.object({
  variantId: z.string().min(1),
  newStock: z.number().int().min(0, "Stock cannot be negative."),
  lowStockThreshold: z.number().int().min(0, "Threshold cannot be negative.").max(500),
  reason: z.string().trim().min(3, "Reason must be at least 3 characters.").max(200),
});

export interface AdminOpsActionResult<T = void> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export async function getAdminInventoryDataAction(): Promise<
  AdminOpsActionResult<AdminInventoryDataDTO>
> {
  try {
    await requireRole(Role.OWNER);

    const [variants, movements] = await Promise.all([
      prisma.productVariant.findMany({
        orderBy: [{ stock: "asc" }, { sku: "asc" }],
        include: {
          product: { select: { name: true, slug: true } },
          color: { select: { name: true } },
        },
      }),
      prisma.inventoryMovement.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          variant: { select: { sku: true, product: { select: { name: true } } } },
          actor: { select: { name: true, email: true } },
        },
      }),
    ]);

    return {
      success: true,
      data: {
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          productName: v.product.name,
          productSlug: v.product.slug,
          colorName: v.color.name,
          size: v.size,
          stock: v.stock,
          lowStockThreshold: v.lowStockThreshold,
        })),
        movements: movements.map((m) => ({
          id: m.id,
          sku: m.variant.sku,
          productName: m.variant.product.name,
          type: m.type as InventoryMovementDTO["type"],
          delta: m.delta,
          reason: m.reason,
          actorName: m.actor?.name || m.actor?.email || "System",
          createdAt: m.createdAt.toISOString(),
        })),
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load inventory data.";
    return { success: false, error: msg };
  }
}

export async function adjustVariantStockAction(input: {
  variantId: string;
  newStock: number;
  lowStockThreshold: number;
  reason: string;
}): Promise<AdminOpsActionResult> {
  try {
    const owner = await requireRole(Role.OWNER);
    const parsed = adjustStockSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid inventory adjustment input.",
      };
    }

    const { variantId, newStock, lowStockThreshold, reason } = parsed.data;

    await prisma.$transaction(async (tx) => {
      const existing = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { id: true, sku: true, stock: true, lowStockThreshold: true },
      });

      if (!existing) {
        throw new Error("Product variant not found.");
      }

      const delta = newStock - existing.stock;

      await tx.productVariant.update({
        where: { id: existing.id },
        data: { stock: newStock, lowStockThreshold },
      });

      if (delta !== 0) {
        await tx.inventoryMovement.create({
          data: {
            variantId: existing.id,
            actorUserId: owner.userId,
            type: InventoryMovementType.ADJUSTMENT,
            delta,
            reason,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorUserId: owner.userId,
          channel: AuditChannel.WEB,
          action: "INVENTORY_ADJUSTMENT",
          entity: existing.sku,
          metadata: {
            previousStock: existing.stock,
            newStock,
            delta,
            lowStockThreshold,
            reason,
          },
        },
      });
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/admin");
    revalidatePath("/shop");
    return { success: true, message: "Variant stock updated and movement logged." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to adjust variant stock.";
    return { success: false, error: msg };
  }
}
