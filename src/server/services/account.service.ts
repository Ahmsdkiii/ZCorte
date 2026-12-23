import "server-only";

import { AppError } from "@/server/lib/errors";
import { accountRepository } from "@/server/repositories/account.repository";
import type { OrderSummaryDTO } from "@/models/types/account";
import type { OrderHistoryQuery, ProfileInput } from "@/validators/account.schema";
import { prisma } from "@/server/db/prisma";

export const accountService = {
  async getProfile(userId: string) {
    const user = await accountRepository.findUser(userId);
    if (!user) throw new AppError("NOT_FOUND", "User account not found.");
    return user;
  },

  async updateProfile(userId: string, input: ProfileInput) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        phone: input.phone || null,
        ...(input.personalizationOptIn !== undefined
          ? { personalizationOptIn: input.personalizationOptIn }
          : {}),
      },
    });
    return user;
  },

  async getOrderHistory(userId: string, query: OrderHistoryQuery) {
    const skip = (query.page - 1) * query.limit;
    const [orders, total] = await Promise.all([
      accountRepository.findOrders(userId, skip, query.limit, prisma),
      accountRepository.countOrders(userId, prisma),
    ]);
    const data: OrderSummaryDTO[] = orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      total: order.total,
      shippingCost: order.shippingCost,
      courierName: order.shippingCourier,
      trackingNumber: order.trackingNumber,
      createdAt: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        id: item.id,
        productName: item.nameSnapshot,
        colorName: item.colorSnapshot,
        size: item.sizeSnapshot,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.unitPrice * item.quantity,
        image: null,
      })),
    }));
    return {
      orders: data,
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  },
};
