import { describe, expect, it, vi } from "vitest";

import { AppError } from "@/server/lib/errors";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  updateStatus: vi.fn(),
  expireOverdue: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/server/services/admin-order.service", () => ({
  adminOrderService: {
    list: mocks.list,
    updateStatus: mocks.updateStatus,
    expireOverdue: mocks.expireOverdue,
  },
}));

import {
  adminExpireOrdersNowAction,
  adminListOrdersAction,
  adminUpdateOrderStatusAction,
} from "@/actions/admin-order.actions";

describe("admin order actions", () => {
  it("returns a paginated order list", async () => {
    mocks.list.mockResolvedValueOnce({ orders: [], total: 0, page: 1, limit: 20 });

    await expect(adminListOrdersAction({})).resolves.toEqual({
      ok: true,
      data: { orders: [], total: 0, page: 1, limit: 20 },
    });
  });

  it("maps service validation errors", async () => {
    mocks.updateStatus.mockRejectedValueOnce(
      new AppError("VALIDATION_ERROR", "Invalid order input.")
    );

    await expect(adminUpdateOrderStatusAction({})).resolves.toMatchObject({
      ok: false,
      code: "VALIDATION_ERROR",
    });
  });

  it("revalidates admin and customer order pages after an update", async () => {
    mocks.updateStatus.mockResolvedValueOnce({
      id: "order-id",
      orderNumber: "ZC-001",
      customerName: "Customer",
      customerEmail: "customer@test.local",
      status: "PROCESSING",
      total: 100000,
      shippingCourier: null,
      trackingNumber: null,
      itemCount: 1,
      createdAt: "2026-12-24T00:00:00.000Z",
    });

    await expect(
      adminUpdateOrderStatusAction({ orderId: "order-id", toStatus: "PROCESSING" })
    ).resolves.toMatchObject({ ok: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/account/orders/ZC-001");
  });

  it("expires overdue orders", async () => {
    mocks.expireOverdue.mockResolvedValueOnce({ expiredCount: 3 });

    await expect(adminExpireOrdersNowAction()).resolves.toEqual({
      ok: true,
      data: { expiredCount: 3 },
    });
  });
});
