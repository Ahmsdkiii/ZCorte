import "server-only";

import { PrismaClient } from "@prisma/client";

import { prisma } from "@/server/db/prisma";

export type AssistantDbClient = PrismaClient;

export const assistantRepository = {
  findLatestOrderByUserId(userId: string, client: AssistantDbClient = prisma) {
    return client.order.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        orderNumber: true,
        status: true,
        shippingCourier: true,
        trackingNumber: true,
      },
    });
  },
};
