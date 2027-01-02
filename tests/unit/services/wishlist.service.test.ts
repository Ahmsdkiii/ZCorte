import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  delete: vi.fn(),
  findActiveProductId: vi.fn(),
  findItem: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/repositories/wishlist.repository", () => ({
  createWishlistItem: mocks.create,
  deleteWishlistItem: mocks.delete,
  findActiveProductId: mocks.findActiveProductId,
  findWishlistItem: mocks.findItem,
  findWishlistItemsByUser: vi.fn(),
  findWishlistProductIdsByUser: vi.fn(),
}));

import { toggleWishlistForUser } from "@/server/services/wishlist.service";

describe("wishlist service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("adds an active product for the current user", async () => {
    mocks.findItem.mockResolvedValue(null);
    mocks.findActiveProductId.mockResolvedValue("product-1");

    const result = await toggleWishlistForUser("customer-1", "product-1");

    expect(mocks.create).toHaveBeenCalledWith("customer-1", "product-1");
    expect(result).toEqual({ wishlisted: true, productId: "product-1" });
  });

  it("removes only the current user's existing wishlist item", async () => {
    mocks.findItem.mockResolvedValue({ id: "wishlist-1" });

    const result = await toggleWishlistForUser("customer-1", "product-1");

    expect(mocks.delete).toHaveBeenCalledWith("customer-1", "product-1");
    expect(result).toEqual({ wishlisted: false, productId: "product-1" });
    expect(mocks.findActiveProductId).not.toHaveBeenCalled();
  });

  it("rejects unavailable products instead of creating a wishlist row", async () => {
    mocks.findItem.mockResolvedValue(null);
    mocks.findActiveProductId.mockResolvedValue(null);

    await expect(toggleWishlistForUser("customer-1", "product-1")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
