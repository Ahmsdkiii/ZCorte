import "server-only";

import { ProductStatus } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export const adminDashboardRepository = {
  findRecentOrders(limit = 50) {
    return prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: { select: { name: true, email: true } },
        items: true,
      },
    });
  },

  findAllProducts() {
    return prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        collection: { select: { name: true } },
        category: { select: { name: true } },
        colors: {
          include: {
            images: { orderBy: { sortOrder: "asc" }, take: 1 },
          },
        },
        variants: { select: { stock: true } },
      },
    });
  },

  updateProductStatus(productId: string, status: ProductStatus) {
    return prisma.product.update({
      where: { id: productId },
      data: { status },
    });
  },
};
