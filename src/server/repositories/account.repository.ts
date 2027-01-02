import "server-only";

import { Prisma, type PrismaClient } from "@prisma/client";
import type { TransactionClient } from "@/server/db/transaction";
import { prisma } from "@/server/db/prisma";

type AccountDbClient = PrismaClient | TransactionClient;

const ACCOUNT_ORDER_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  total: true,
  shippingCost: true,
  shippingCourier: true,
  trackingNumber: true,
  createdAt: true,
  items: {
    select: {
      id: true,
      nameSnapshot: true,
      colorSnapshot: true,
      sizeSnapshot: true,
      quantity: true,
      unitPrice: true,
    },
  },
} satisfies Prisma.OrderSelect;

export const accountRepository = {
  findUser(userId: string, db: AccountDbClient = prisma) {
    return db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        personalizationOptIn: true,
        createdAt: true,
        addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] },
      },
    });
  },

  updateUser(userId: string, data: Prisma.UserUpdateInput, db: AccountDbClient = prisma) {
    return db.user.update({ where: { id: userId }, data });
  },

  findOrders(userId: string, skip: number, take: number, db: AccountDbClient = prisma) {
    return db.order.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
      select: ACCOUNT_ORDER_SELECT,
    });
  },

  countOrders(userId: string, db: AccountDbClient = prisma) {
    return db.order.count({ where: { userId } });
  },
};
