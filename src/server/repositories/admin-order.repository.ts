import "server-only";

import { Prisma, type OrderStatus } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";
import type { AdminOrderListInput } from "@/validators/admin-order.schema";

type AdminOrderDbClient = typeof prisma | TransactionClient;

const ADMIN_ORDER_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  total: true,
  shippingCourier: true,
  trackingNumber: true,
  createdAt: true,
  user: { select: { name: true, email: true } },
  _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

const ADMIN_ORDER_UPDATE_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  total: true,
  shippingCourier: true,
  trackingNumber: true,
  createdAt: true,
  user: { select: { name: true, email: true } },
  _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

export type AdminOrderRecord = Prisma.OrderGetPayload<{ select: typeof ADMIN_ORDER_SELECT }>;
export type AdminUpdatedOrderRecord = Prisma.OrderGetPayload<{
  select: typeof ADMIN_ORDER_UPDATE_SELECT;
}>;

function toWhere(input: AdminOrderListInput): Prisma.OrderWhereInput {
  const query = input.query?.trim();
  return {
    ...(input.status ? { status: input.status } : {}),
    ...(input.from || input.to
      ? {
          createdAt: {
            ...(input.from ? { gte: input.from } : {}),
            ...(input.to ? { lte: input.to } : {}),
          },
        }
      : {}),
    ...(query
      ? {
          OR: [
            { orderNumber: { contains: query, mode: "insensitive" } },
            { user: { email: { contains: query, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
}

export const adminOrderRepository = {
  async list(input: AdminOrderListInput) {
    const where = toWhere(input);
    const skip = (input.page - 1) * input.limit;
    const [orders, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take: input.limit,
        select: ADMIN_ORDER_SELECT,
      }),
      prisma.order.count({ where }),
    ]);
    return { orders, total };
  },

  async findForStatusUpdate(orderId: string, tx: TransactionClient) {
    return tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, orderNumber: true, status: true },
    });
  },

  async updateStatus(
    input: {
      orderId: string;
      fromStatus: OrderStatus;
      toStatus: OrderStatus;
      shippingCourier?: string;
      trackingNumber?: string;
    },
    tx: TransactionClient
  ) {
    return tx.order.updateMany({
      where: { id: input.orderId, status: input.fromStatus },
      data: {
        status: input.toStatus,
        ...(input.shippingCourier !== undefined ? { shippingCourier: input.shippingCourier } : {}),
        ...(input.trackingNumber !== undefined ? { trackingNumber: input.trackingNumber } : {}),
      },
    });
  },

  async findById(orderId: string, tx: AdminOrderDbClient = prisma) {
    return tx.order.findUnique({ where: { id: orderId }, select: ADMIN_ORDER_UPDATE_SELECT });
  },
};
