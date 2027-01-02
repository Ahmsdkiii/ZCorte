import { InventoryMovementType, ProductStatus, Role } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { inventoryService } from "@/server/services/inventory.service";
import {
  createInventoryTestFixtures,
  type InventoryTestFixtureContext,
} from "./helpers/inventory-test-data";

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide both database URLs directly.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for inventory integration tests.");
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { currentUser: null as AuthContext | null };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guards", () => ({
  requireRole: vi.fn(async (requiredRole: Role) => {
    if (!authState.currentUser) throw new AppError("UNAUTHENTICATED", "Authentication required.");
    if (authState.currentUser.role !== requiredRole) {
      throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
    }
    return authState.currentUser;
  }),
}));

import { adjustVariantStockAction } from "@/actions/admin-inventory.actions";

const runPrefix = `__test_inventory_${Date.now()}`;
let fixtures: InventoryTestFixtureContext | undefined;

function currentFixtures(): InventoryTestFixtureContext {
  if (!fixtures) throw new Error("Inventory integration fixtures are not initialized.");
  return fixtures;
}

function useRole(userId: string, role: Role, email = currentFixtures().ownerEmail): void {
  authState.currentUser = { userId, email, name: "Inventory Test", role };
}

async function adjust(
  variantId: string,
  expectedStock: number,
  newStock: number,
  lowStockThreshold = 5
) {
  return inventoryService.adjustStock({
    variantId,
    expectedStock,
    newStock,
    lowStockThreshold,
    reason: "Inventory integration adjustment.",
  });
}

describe.skipIf(process.env.NODE_ENV === "production")("inventory service integration", () => {
  beforeAll(async () => {
    fixtures = await createInventoryTestFixtures(runPrefix);
    useRole(fixtures.ownerId, Role.OWNER);
  });

  afterAll(async () => {
    if (fixtures) await fixtures.cleanup();
  });

  it("adjusts stock up and down with ledger and audit rows", async () => {
    const variant = await currentFixtures().createVariant({ stock: 10, threshold: 5 });
    await adjust(variant.id, 10, 14, 6);
    await adjust(variant.id, 14, 7, 4);

    const [saved, movements, audits] = await Promise.all([
      prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } }),
      prisma.inventoryMovement.findMany({
        where: { variantId: variant.id, type: InventoryMovementType.ADJUSTMENT },
        orderBy: { createdAt: "asc" },
      }),
      prisma.auditLog.findMany({ where: { entity: variant.sku, action: "INVENTORY_ADJUSTMENT" } }),
    ]);
    expect(saved).toMatchObject({ stock: 7, lowStockThreshold: 4 });
    expect(movements.map((movement) => movement.delta)).toEqual([4, -7]);
    expect(audits).toHaveLength(2);
    expect(audits[0]?.actorUserId).toBe(currentFixtures().ownerId);
  });

  it("records the audit but no adjustment movement for zero delta", async () => {
    const variant = await currentFixtures().createVariant({ stock: 5, threshold: 5 });
    await adjust(variant.id, 5, 5);

    expect(
      await prisma.inventoryMovement.count({
        where: { variantId: variant.id, type: InventoryMovementType.ADJUSTMENT },
      })
    ).toBe(0);
    expect(
      await prisma.auditLog.count({
        where: { entity: variant.sku, action: "INVENTORY_ADJUSTMENT" },
      })
    ).toBe(1);
  });

  it("returns CONFLICT on stale expected stock without partial writes", async () => {
    const variant = await currentFixtures().createVariant({ stock: 10, threshold: 5 });

    await expect(adjust(variant.id, 9, 12)).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("Reload inventory"),
    });
    expect(
      await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })
    ).toMatchObject({ stock: 10, lowStockThreshold: 5 });
    expect(
      await prisma.inventoryMovement.count({
        where: { variantId: variant.id, type: InventoryMovementType.ADJUSTMENT },
      })
    ).toBe(0);
    expect(
      await prisma.auditLog.count({
        where: { entity: variant.sku, action: "INVENTORY_ADJUSTMENT" },
      })
    ).toBe(0);
  });

  it("rejects negative stock through the validated action", async () => {
    const variant = await currentFixtures().createVariant({ stock: 10, threshold: 5 });

    await expect(
      adjustVariantStockAction({
        variantId: variant.id,
        expectedStock: 10,
        newStock: -1,
        lowStockThreshold: 5,
        reason: "Invalid negative value",
      })
    ).resolves.toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
  });

  it("filters low stock by each variant threshold and active status option", async () => {
    const low = await currentFixtures().createVariant({ stock: 4, threshold: 5 });
    const above = await currentFixtures().createVariant({ stock: 4, threshold: 3 });
    const equal = await currentFixtures().createVariant({ stock: 3, threshold: 3 });
    const archived = await currentFixtures().createVariant({
      stock: 0,
      threshold: 5,
      status: ProductStatus.ARCHIVED,
    });
    const [allLow, activeLow] = await Promise.all([
      inventoryService.listLow(),
      inventoryService.listLow({ activeOnly: true }),
    ]);
    const fixtureIds = new Set([low.id, above.id, equal.id, archived.id]);
    const allIds = new Set(allLow.filter((row) => fixtureIds.has(row.id)).map((row) => row.id));
    const activeIds = new Set(
      activeLow.filter((row) => fixtureIds.has(row.id)).map((row) => row.id)
    );

    expect(allIds).toEqual(new Set([low.id, equal.id, archived.id]));
    expect(activeIds).toEqual(new Set([low.id, equal.id]));
  });

  it("rejects non-OWNER requests", async () => {
    useRole(currentFixtures().customerId, Role.CUSTOMER, "inventory-customer@test.local");

    await expect(inventoryService.listLow()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
