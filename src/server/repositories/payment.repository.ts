import "server-only";

import { OrderActorType, OrderStatus, PaymentMethod, PaymentStatus, Prisma } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";

const PAYMENT_ORDER_SELECT = {
  id: true,
  orderNumber: true,
  userId: true,
  status: true,
  total: true,
  expiresAt: true,
  payments: {
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    take: 1,
    select: {
      id: true,
      method: true,
      provider: true,
      providerRef: true,
      status: true,
      amount: true,
    },
  },
} satisfies Prisma.OrderSelect;

const PROVIDER_PAYMENT_SELECT = {
  id: true,
  orderId: true,
  method: true,
  status: true,
  amount: true,
  providerRef: true,
  order: {
    select: {
      orderNumber: true,
      userId: true,
      status: true,
      total: true,
      expiresAt: true,
    },
  },
} satisfies Prisma.PaymentSelect;

export interface CreatePendingPaymentInput {
  orderId: string;
  method: PaymentMethod;
  provider: string;
  providerRef: string;
  amount: number;
}

export const paymentRepository = {
  async findProviderOwner(providerRef: string) {
    return prisma.payment.findUnique({
      where: { providerRef },
      select: { order: { select: { userId: true } } },
    });
  },

  async lockOrderByNumber(orderNumber: string, tx: TransactionClient): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "orders" WHERE "orderNumber" = ${orderNumber} FOR UPDATE
    `;
    return rows.length > 0;
  },

  async lockOrderById(orderId: string, tx: TransactionClient): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE
    `;
    return rows.length > 0;
  },

  async findUserOrder(orderNumber: string, userId: string, tx: TransactionClient) {
    return tx.order.findFirst({
      where: { orderNumber, userId },
      select: PAYMENT_ORDER_SELECT,
    });
  },

  async findPaymentByProviderRef(providerRef: string, tx: TransactionClient) {
    return tx.payment.findUnique({
      where: { providerRef },
      select: PROVIDER_PAYMENT_SELECT,
    });
  },

  async createPendingPayment(input: CreatePendingPaymentInput, tx: TransactionClient) {
    const latestPayment = await tx.payment.findFirst({
      where: { orderId: input.orderId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { createdAt: true },
    });
    const currentTime = Date.now();
    const createdAt = latestPayment
      ? new Date(Math.max(currentTime, latestPayment.createdAt.getTime() + 1))
      : new Date(currentTime);

    return tx.payment.create({
      data: {
        orderId: input.orderId,
        method: input.method,
        provider: input.provider,
        providerRef: input.providerRef,
        status: PaymentStatus.PENDING,
        amount: input.amount,
        createdAt,
      },
      select: { id: true, method: true, amount: true, provider: true, providerRef: true },
    });
  },

  async expirePendingPayments(orderId: string, tx: TransactionClient) {
    return tx.payment.updateMany({
      where: { orderId, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.EXPIRED },
    });
  },

  async expireUnsettledPayments(orderId: string, tx: TransactionClient) {
    return tx.payment.updateMany({
      where: {
        orderId,
        status: {
          in: [PaymentStatus.PENDING, PaymentStatus.FAILED, PaymentStatus.NEEDS_ATTENTION],
        },
      },
      data: { status: PaymentStatus.EXPIRED },
    });
  },

  async failPendingPayments(orderId: string, tx: TransactionClient) {
    return tx.payment.updateMany({
      where: { orderId, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.FAILED },
    });
  },

  async hasPayments(orderId: string, tx: TransactionClient): Promise<boolean> {
    return (
      (await tx.payment.count({
        where: { orderId },
      })) > 0
    );
  },

  async updatePaymentStatus(
    paymentId: string,
    fromStatus: PaymentStatus,
    toStatus: PaymentStatus,
    tx: TransactionClient,
    paidAt?: Date
  ) {
    return tx.payment.updateMany({
      where: { id: paymentId, status: fromStatus },
      data: {
        status: toStatus,
        ...(paidAt ? { paidAt } : {}),
      },
    });
  },

  async markOrderPaid(orderId: string, paidAt: Date, tx: TransactionClient) {
    return tx.order.updateMany({
      where: { id: orderId, status: OrderStatus.PENDING_PAYMENT },
      data: { status: OrderStatus.PAID, paidAt },
    });
  },

  async createPaidStatusHistory(
    input: { orderId: string; actorUserId: string | null; reason: string },
    tx: TransactionClient
  ) {
    return tx.orderStatusHistory.create({
      data: {
        orderId: input.orderId,
        fromStatus: OrderStatus.PENDING_PAYMENT,
        toStatus: OrderStatus.PAID,
        actorUserId: input.actorUserId,
        actorType: input.actorUserId ? OrderActorType.CUSTOMER : OrderActorType.SYSTEM,
        reason: input.reason,
      },
    });
  },
};
