import { ProductStatus } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { ErrorCode } from "@/lib/action-result";
import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { cartService } from "@/server/services/cart.service";
import {
  cleanupTestData,
  createTestUser,
  createTestVariant,
  type TestUserRecord,
} from "./helpers/test-data";

const mockAuthState = vi.hoisted(() => {
  if (!process.env.DATABASE_URL && typeof process.loadEnvFile === "function") {
    try {
      process.loadEnvFile(".env");
    } catch {
      // Ignore missing .env when DATABASE_URL is supplied by environment.
    }
  }
  return { currentUser: null as AuthContext | null };
});

// Marker package noop for Vitest node environment.
vi.mock("server-only", () => ({}));

vi.mock("@/server/auth/guards", () => ({
  requireUser: vi.fn(async () => {
    if (!mockAuthState.currentUser) {
      throw new AppError("UNAUTHENTICATED", "Authentication required.");
    }
    return mockAuthState.currentUser;
  }),
}));

async function expectAppErrorCode(promise: Promise<unknown>, code: ErrorCode): Promise<void> {
  try {
    await promise;
    expect.unreachable(`Expected AppError(${code}) to be thrown.`);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    if (error instanceof AppError) {
      expect(error.code).toBe(code);
    }
  }
}

async function clearUserCart(userId: string): Promise<void> {
  await prisma.cartItem.deleteMany({ where: { cart: { userId } } });
}

describe.skipIf(process.env.NODE_ENV === "production")("cartService integration", () => {
  let userA: TestUserRecord;
  let userB: TestUserRecord;

  beforeAll(async () => {
    userA = await createTestUser("a");
    userB = await createTestUser("b");
  });

  beforeEach(async () => {
    mockAuthState.currentUser = userA;
    await clearUserCart(userA.userId);
    await clearUserCart(userB.userId);
  });

  afterAll(async () => {
    await cleanupTestData();
  });

  it("(1) addItem creates a new cart item with exact quantity", async () => {
    const variant = await createTestVariant({ stock: 5, price: 300_000 });
    const cart = await cartService.addItem({ variantId: variant.variantId, quantity: 2 });

    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({
      variantId: variant.variantId,
      quantity: 2,
      unitPrice: 300_000,
      lineTotal: 600_000,
      isAvailable: true,
    });
    expect(cart.itemCount).toBe(2);
    expect(cart.subtotal).toBe(600_000);
  });

  it("(2) addItem on existing variant sums the quantity", async () => {
    const variant = await createTestVariant({ stock: 10 });
    await cartService.addItem({ variantId: variant.variantId, quantity: 2 });
    const cart = await cartService.addItem({ variantId: variant.variantId, quantity: 3 });

    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]?.quantity).toBe(5);
    expect(cart.itemCount).toBe(5);
  });

  it("(3) throws OUT_OF_STOCK when requested quantity exceeds stock", async () => {
    const variant = await createTestVariant({ stock: 2 });
    await expectAppErrorCode(
      cartService.addItem({ variantId: variant.variantId, quantity: 3 }),
      "OUT_OF_STOCK"
    );
  });

  it("(4) throws VALIDATION_ERROR when combined line quantity exceeds 10", async () => {
    const variant = await createTestVariant({ stock: 20 });
    await cartService.addItem({ variantId: variant.variantId, quantity: 7 });

    await expectAppErrorCode(
      cartService.addItem({ variantId: variant.variantId, quantity: 4 }),
      "VALIDATION_ERROR"
    );
  });

  it("(5) throws NOT_FOUND for variant belonging to non-ACTIVE product", async () => {
    const draftVariant = await createTestVariant({ stock: 5, status: ProductStatus.DRAFT });
    await expectAppErrorCode(
      cartService.addItem({ variantId: draftVariant.variantId, quantity: 1 }),
      "NOT_FOUND"
    );
  });

  it("(6) blocks IDOR on updateItem and removeItem with NOT_FOUND", async () => {
    const variant = await createTestVariant({ stock: 5 });
    const cartA = await cartService.addItem({ variantId: variant.variantId, quantity: 2 });
    const itemId = cartA.items[0]?.itemId ?? "";

    mockAuthState.currentUser = userB;
    await expectAppErrorCode(cartService.updateItem({ itemId, quantity: 1 }), "NOT_FOUND");
    await expectAppErrorCode(cartService.removeItem({ itemId }), "NOT_FOUND");

    mockAuthState.currentUser = userA;
    const verifiedCartA = await cartService.getCart();
    expect(verifiedCartA.items).toHaveLength(1);
    expect(verifiedCartA.items[0]?.itemId).toBe(itemId);
  });

  it("(7) removeItem is idempotent when called twice", async () => {
    const variant = await createTestVariant({ stock: 5 });
    const cart = await cartService.addItem({ variantId: variant.variantId, quantity: 1 });
    const itemId = cart.items[0]?.itemId ?? "";

    const firstRemoval = await cartService.removeItem({ itemId });
    const secondRemoval = await cartService.removeItem({ itemId });

    expect(firstRemoval.items).toHaveLength(0);
    expect(secondRemoval.items).toHaveLength(0);
  });

  it("(8) mergeGuestCart clamps to min(10, stock), reports skipped, and stays idempotent", async () => {
    const vLowStock = await createTestVariant({ stock: 3 });
    const vHighStock = await createTestVariant({ stock: 15 });
    const vZeroStock = await createTestVariant({ stock: 0 });
    const vDraft = await createTestVariant({ stock: 5, status: ProductStatus.DRAFT });

    await cartService.addItem({ variantId: vLowStock.variantId, quantity: 2 });
    await cartService.addItem({ variantId: vHighStock.variantId, quantity: 6 });

    const payload = {
      items: [
        { variantId: vLowStock.variantId, quantity: 5 },
        { variantId: vHighStock.variantId, quantity: 7 },
        { variantId: vZeroStock.variantId, quantity: 1 },
        { variantId: vDraft.variantId, quantity: 1 },
        { variantId: "nonexistent_variant_id", quantity: 1 },
      ],
    };

    const first = await cartService.mergeGuestCart(payload);
    const second = await cartService.mergeGuestCart(payload);

    expect(first.cart.items.find((i) => i.variantId === vLowStock.variantId)?.quantity).toBe(3);
    expect(first.cart.items.find((i) => i.variantId === vHighStock.variantId)?.quantity).toBe(10);
    expect(first.skipped).toEqual([
      { variantId: vZeroStock.variantId, reason: "OUT_OF_STOCK" },
      { variantId: vDraft.variantId, reason: "PRODUCT_INACTIVE" },
      { variantId: "nonexistent_variant_id", reason: "VARIANT_NOT_FOUND" },
    ]);
    expect(second.cart.items.find((i) => i.variantId === vLowStock.variantId)?.quantity).toBe(3);
    expect(second.cart.items.find((i) => i.variantId === vHighStock.variantId)?.quantity).toBe(10);
  });

  it("(9) getCart uses DB price/subtotal and marks isAvailable false when stock < quantity", async () => {
    const variant = await createTestVariant({ stock: 5, price: 350_000 });
    await cartService.addItem({ variantId: variant.variantId, quantity: 3 });

    await prisma.product.update({ where: { id: variant.productId }, data: { price: 400_000 } });
    await prisma.productVariant.update({ where: { id: variant.variantId }, data: { stock: 2 } });

    const cart = await cartService.getCart();
    expect(cart.items[0]).toMatchObject({
      unitPrice: 400_000,
      lineTotal: 1_200_000,
      stock: 2,
      isAvailable: false,
    });
    expect(cart.subtotal).toBe(1_200_000);
  });
});
