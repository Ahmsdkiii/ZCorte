import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  requireRole: vi.fn(),
  listItems: vi.fn(),
  listProductIds: vi.fn(),
  remove: vi.fn(),
  toggle: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/server/auth/guards", () => ({ requireRole: mocks.requireRole }));
vi.mock("@/server/services/wishlist.service", () => ({
  listWishlistItems: mocks.listItems,
  listWishlistProductIds: mocks.listProductIds,
  removeWishlistForUser: mocks.remove,
  toggleWishlistForUser: mocks.toggle,
}));

import {
  getWishlistProductIdsAction,
  removeWishlistItemAction,
  toggleWishlistAction,
} from "@/actions/wishlist.actions";

const customer = {
  userId: "customer-1",
  email: "customer@test.local",
  name: "Customer",
  role: Role.CUSTOMER,
};

describe("wishlist actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireRole.mockResolvedValue(customer);
  });

  it("uses the authenticated customer for wishlist IDs", async () => {
    mocks.listProductIds.mockResolvedValue(["product-1"]);

    await expect(getWishlistProductIdsAction()).resolves.toEqual({
      authenticated: true,
      productIds: ["product-1"],
    });
    expect(mocks.requireRole).toHaveBeenCalledWith(Role.CUSTOMER);
    expect(mocks.listProductIds).toHaveBeenCalledWith("customer-1");
  });

  it("validates product ID before toggling", async () => {
    await expect(toggleWishlistAction(" ")).resolves.toMatchObject({
      success: false,
      error: "Invalid product identifier.",
    });
    expect(mocks.toggle).not.toHaveBeenCalled();
  });

  it("revalidates wishlist after a successful toggle", async () => {
    mocks.toggle.mockResolvedValue({ wishlisted: true, productId: "product-1" });

    await expect(toggleWishlistAction("product-1")).resolves.toMatchObject({ success: true });
    expect(mocks.toggle).toHaveBeenCalledWith("customer-1", "product-1");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/account/wishlist");
  });

  it("removes a product for the authenticated customer", async () => {
    await expect(removeWishlistItemAction("product-1")).resolves.toEqual({ success: true });
    expect(mocks.remove).toHaveBeenCalledWith("customer-1", "product-1");
  });
});
