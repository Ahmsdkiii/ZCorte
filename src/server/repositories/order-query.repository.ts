import "server-only";

import { prisma } from "@/server/db/prisma";

export const orderQueryRepository = {
  findOrderDetailByNumber(orderNumber: string) {
    return prisma.order.findUnique({
      where: { orderNumber },
      include: {
        user: { select: { name: true, email: true } },
        items: {
          include: {
            product: {
              select: {
                slug: true,
                colors: {
                  take: 1,
                  include: {
                    images: { orderBy: { sortOrder: "asc" }, take: 1 },
                  },
                },
              },
            },
          },
        },
        payments: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 },
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });
  },

  findLatestSummaryByUserId(userId: string) {
    return prisma.order.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        orderNumber: true,
        status: true,
        total: true,
        shippingCourier: true,
        trackingNumber: true,
      },
    });
  },
};
