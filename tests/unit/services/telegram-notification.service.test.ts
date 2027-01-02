import { NotificationType, OrderStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findNotifications: vi.fn(),
  findOwners: vi.fn(),
  findPaidOrders: vi.fn(),
  listLow: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/prisma", () => ({
  prisma: {
    notificationLog: {
      findMany: mocks.findNotifications,
      upsert: mocks.upsert,
    },
    order: { findMany: mocks.findPaidOrders },
    user: { findMany: mocks.findOwners },
  },
}));
vi.mock("@/server/services/inventory.service", () => ({
  inventoryService: { listLow: mocks.listLow },
}));

import { telegramNotificationService } from "@/server/services/telegram-notification.service";

describe("telegramNotificationService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.upsert.mockResolvedValue({ id: "notification-1" });
  });

  it("persists ORDER_PAID once per owner using its dedupe key", async () => {
    mocks.findOwners.mockResolvedValue([{ id: "owner-1" }]);

    await telegramNotificationService.recordPaymentNotification({
      orderNumber: "ZCT-2041-0001",
      paymentId: "payment-1",
      type: NotificationType.ORDER_PAID,
      expectedAmount: 125_000,
      receivedAmount: 125_000,
    });

    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          recipientKey_dedupeKey: {
            recipientKey: "owner:owner-1",
            dedupeKey: "ORDER_PAID:ZCT-2041-0001",
          },
        },
        create: expect.objectContaining({ type: NotificationType.ORDER_PAID }),
      })
    );
  });

  it("syncs LOW_STOCK and paid-order events to NotificationLog", async () => {
    mocks.listLow.mockResolvedValue([
      {
        id: "variant-1",
        productName: "Linen Shirt",
        colorName: "Black",
        size: "M",
        stock: 1,
      },
    ]);
    mocks.findPaidOrders.mockResolvedValue([
      { orderNumber: "ZCT-2041-0001", status: OrderStatus.PAID, total: 125_000 },
    ]);

    await telegramNotificationService.syncLiveAlerts("owner-1");

    expect(mocks.upsert).toHaveBeenCalledTimes(2);
    expect(mocks.upsert.mock.calls.map(([input]) => input.create.type)).toEqual([
      NotificationType.LOW_STOCK,
      NotificationType.ORDER_PAID,
    ]);
    expect(mocks.upsert.mock.calls[0]?.[0].where).toEqual({
      recipientKey_dedupeKey: {
        recipientKey: "owner:owner-1",
        dedupeKey: "LOW_STOCK:variant-1:1",
      },
    });
  });

  it("scopes the inbox to the requested owner", async () => {
    mocks.findNotifications.mockResolvedValue([]);

    await telegramNotificationService.listNotifications("owner-2");

    expect(mocks.findNotifications).toHaveBeenCalledWith({
      where: { recipientKey: "owner:owner-2" },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
  });
});
