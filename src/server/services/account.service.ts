import "server-only";

import { AppError } from "@/server/lib/errors";
import { accountRepository } from "@/server/repositories/account.repository";
import type { OrderSummaryDTO } from "@/models/types/account";
import type { CheckoutPrefillDTO } from "@/models/types/checkout";
import type { OrderHistoryQuery, ProfileInput } from "@/validators/account.schema";

export const accountService = {
  async getProfile(userId: string) {
    const user = await accountRepository.findUser(userId);
    if (!user) throw new AppError("NOT_FOUND", "User account not found.");
    return user;
  },

  async getCheckoutPrefill(userId: string): Promise<CheckoutPrefillDTO> {
    const user = await accountRepository.findUser(userId);
    if (!user) {
      return { email: "", name: "", phone: "", addresses: [] };
    }
    return {
      email: user.email,
      name: user.name ?? "",
      phone: user.phone ?? "",
      addresses: user.addresses.map((address) => ({
        id: address.id,
        recipientName: address.recipientName,
        phone: address.phone,
        street: address.street,
        apartment: address.apartment,
        city: address.city,
        province: address.province,
        postalCode: address.postalCode,
        isDefault: address.isDefault,
      })),
    };
  },

  async updateProfile(userId: string, input: ProfileInput) {
    return accountRepository.updateUser(userId, {
      name: input.name,
      phone: input.phone || null,
      ...(input.personalizationOptIn !== undefined
        ? { personalizationOptIn: input.personalizationOptIn }
        : {}),
    });
  },

  async getOrderHistory(userId: string, query: OrderHistoryQuery) {
    const skip = (query.page - 1) * query.limit;
    const [orders, total] = await Promise.all([
      accountRepository.findOrders(userId, skip, query.limit),
      accountRepository.countOrders(userId),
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
