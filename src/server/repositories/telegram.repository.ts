import "server-only";

import {
  AuditChannel,
  NotificationStatus,
  NotificationType,
  OrderStatus,
  Prisma,
  Role,
} from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export const telegramRepository = {
  findOwnerIds() {
    return prisma.user.findMany({
      where: { role: Role.OWNER },
      select: { id: true },
    });
  },

  upsertNotificationLog(input: {
    recipientKey: string;
    dedupeKey: string;
    type: NotificationType;
    sentAt: Date;
    payload: Prisma.InputJsonObject;
  }) {
    return prisma.notificationLog.upsert({
      where: {
        recipientKey_dedupeKey: {
          recipientKey: input.recipientKey,
          dedupeKey: input.dedupeKey,
        },
      },
      update: {},
      create: {
        recipientKey: input.recipientKey,
        type: input.type,
        dedupeKey: input.dedupeKey,
        status: NotificationStatus.SENT,
        sentAt: input.sentAt,
        attemptCount: 1,
        payload: input.payload,
      },
    });
  },

  findNotificationsByRecipient(recipientKey: string, limit = 30) {
    return prisma.notificationLog.findMany({
      where: { recipientKey },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  findRecentPaidOrShippedOrders(limit = 5) {
    return prisma.order.findMany({
      where: { status: { in: [OrderStatus.PAID, OrderStatus.SHIPPED] } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  findOrderForCommand(orderNumber: string) {
    return prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
  },

  createSimulatorCommandAudit(input: {
    actorUserId: string;
    entity: string;
    rawCommand: string;
    executedAt: Date;
  }) {
    return prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        channel: AuditChannel.SIMULATOR,
        action: "TELEGRAM_COMMAND",
        entity: input.entity,
        metadata: { rawCommand: input.rawCommand, executedAt: input.executedAt.toISOString() },
      },
    });
  },
};
