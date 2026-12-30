import "server-only";

import { NotificationStatus, NotificationType, OrderStatus, Role } from "@prisma/client";
import type {
  TelegramNotificationDTO,
  TelegramNotificationStatus,
  TelegramNotificationType,
} from "@/models/types/telegram";
import { prisma } from "@/server/db/prisma";
import { inventoryService } from "@/server/services/inventory.service";

function extractNotificationText(raw: unknown): { title: string; body: string } {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const title = typeof obj.title === "string" ? obj.title : "System Alert";
  const body = typeof obj.body === "string" ? obj.body : JSON.stringify(obj);
  return { title, body };
}

export const telegramNotificationService = {
  async recordPaymentNotification(input: {
    orderNumber: string;
    paymentId: string;
    type: typeof NotificationType.ORDER_PAID | typeof NotificationType.PAYMENT_NEEDS_ATTENTION;
    expectedAmount: number;
    receivedAmount: number;
  }): Promise<void> {
    const owners = await prisma.user.findMany({
      where: { role: Role.OWNER },
      select: { id: true },
    });
    const now = new Date();
    const isPaid = input.type === NotificationType.ORDER_PAID;

    for (const owner of owners) {
      const dedupeKey = isPaid
        ? `ORDER_PAID:${input.orderNumber}`
        : `PAYMENT_NEEDS_ATTENTION:${input.paymentId}`;
      const amountDetails = `Expected Rp${input.expectedAmount.toLocaleString("id-ID")}, received Rp${input.receivedAmount.toLocaleString("id-ID")}.`;
      await prisma.notificationLog.upsert({
        where: { recipientKey_dedupeKey: { recipientKey: `owner:${owner.id}`, dedupeKey } },
        update: {},
        create: {
          recipientKey: `owner:${owner.id}`,
          type: input.type,
          dedupeKey,
          status: NotificationStatus.SENT,
          sentAt: now,
          attemptCount: 1,
          payload: {
            title: isPaid ? `Order Verified: #${input.orderNumber}` : "Payment Needs Attention",
            body: isPaid
              ? `Order #${input.orderNumber} payment is confirmed. ${amountDetails}`
              : `Payment for order #${input.orderNumber} does not match the order total. ${amountDetails}`,
          },
        },
      });
    }
  },

  async listNotifications(ownerUserId: string): Promise<TelegramNotificationDTO[]> {
    const rows = await prisma.notificationLog.findMany({
      where: { recipientKey: `owner:${ownerUserId}` },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    return rows.map((row) => {
      const { title, body } = extractNotificationText(row.payload);
      return {
        id: row.id,
        type: row.type as TelegramNotificationType,
        status: row.status as TelegramNotificationStatus,
        title,
        body,
        dedupeKey: row.dedupeKey,
        createdAt: row.createdAt.toISOString(),
        sentAt: row.sentAt ? row.sentAt.toISOString() : null,
      };
    });
  },

  async syncLiveAlerts(ownerUserId: string): Promise<number> {
    const recipientKey = `owner:${ownerUserId}`;
    const now = new Date();
    let syncedCount = 0;

    const [lowVariants, paidOrders] = await Promise.all([
      inventoryService.listLow({ activeOnly: true, limit: 10 }),
      prisma.order.findMany({
        where: { status: { in: [OrderStatus.PAID, OrderStatus.SHIPPED] } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

    for (const variant of lowVariants) {
      const type = variant.stock === 0 ? NotificationType.OUT_OF_STOCK : NotificationType.LOW_STOCK;
      const dedupeKey = `${type}:${variant.id}:${variant.stock}`;
      const sizeLabel = variant.size ? `Size ${variant.size}` : "One Size";
      await prisma.notificationLog.upsert({
        where: { recipientKey_dedupeKey: { recipientKey, dedupeKey } },
        update: {},
        create: {
          recipientKey,
          type,
          dedupeKey,
          status: NotificationStatus.SENT,
          sentAt: now,
          attemptCount: 1,
          payload: {
            title:
              variant.stock === 0
                ? `Out of Stock: ${variant.productName}`
                : `Low Stock Alert: ${variant.productName}`,
            body: `${variant.productName} (${variant.colorName}, ${sizeLabel}) has ${variant.stock} unit(s) remaining.`,
          },
        },
      });
      syncedCount += 1;
    }

    for (const order of paidOrders) {
      const dedupeKey = `ORDER_PAID:${order.orderNumber}`;
      await prisma.notificationLog.upsert({
        where: { recipientKey_dedupeKey: { recipientKey, dedupeKey } },
        update: {},
        create: {
          recipientKey,
          type: NotificationType.ORDER_PAID,
          dedupeKey,
          status: NotificationStatus.SENT,
          sentAt: now,
          attemptCount: 1,
          payload: {
            title: `Order Verified: #${order.orderNumber}`,
            body: `Order #${order.orderNumber} (${order.status.replace("_", " ")}) totaling Rp${order.total.toLocaleString("id-ID")} is confirmed in the ledger.`,
          },
        },
      });
      syncedCount += 1;
    }

    return syncedCount;
  },
};
