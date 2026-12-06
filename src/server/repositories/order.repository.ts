import "server-only";

import {
  OrderActorType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
} from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";

type OrderDbClient = PrismaClient | TransactionClient;

const ORDER_RESULT_SELECT = {
  id: true,
  orderNumber: true,
  expiresAt: true,
  payments: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: { method: true, amount: true },
  },
} satisfies Prisma.OrderSelect;

export interface OrderItemSnapshotInput {
  variantId: string;
  productId: string;
  nameSnapshot: string;
  colorSnapshot: string;
  sizeSnapshot: string | null;
  unitPrice: number;
  quantity: number;
}

export interface CreatePendingOrderInput {
  orderNumber: string;
  userId: string;
  idempotencyKey: string;
  subtotal: number;
  shippingCost: number;
  total: number;
  shippingMethod: string;
  shippingAddress: Prisma.InputJsonObject;
  expiresAt: Date;
  paymentMethod: PaymentMethod;
  items: OrderItemSnapshotInput[];
}

function toOrderItemCreateInput(
  item: OrderItemSnapshotInput
): Prisma.OrderItemCreateWithoutOrderInput {
  return {
    nameSnapshot: item.nameSnapshot,
    colorSnapshot: item.colorSnapshot,
    sizeSnapshot: item.sizeSnapshot,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    variant: { connect: { id: item.variantId } },
    product: { connect: { id: item.productId } },
  };
}

function toPaymentCreateInput(
  input: CreatePendingOrderInput
): Prisma.PaymentCreateWithoutOrderInput {
  return {
    method: input.paymentMethod,
    provider: "simulated",
    providerRef: `sim_${input.orderNumber}`,
    status: PaymentStatus.PENDING,
    amount: input.total,
  };
}

function toInitialHistoryCreateInput(
  userId: string
): Prisma.OrderStatusHistoryCreateWithoutOrderInput {
  return {
    fromStatus: null,
    toStatus: OrderStatus.PENDING_PAYMENT,
    actor: { connect: { id: userId } },
    actorType: OrderActorType.CUSTOMER,
    reason: "Order placed.",
  };
}

export const orderRepository = {
  async lockUserForOrders(userId: string, tx: TransactionClient): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE
    `;
    return rows.length > 0;
  },

  async findByIdempotencyKey(userId: string, idempotencyKey: string, tx: OrderDbClient = prisma) {
    return tx.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      select: ORDER_RESULT_SELECT,
    });
  },

  async countPendingByUserId(userId: string, tx: TransactionClient): Promise<number> {
    return tx.order.count({
      where: { userId, status: OrderStatus.PENDING_PAYMENT },
    });
  },

  async incrementSequence(period: string, tx: TransactionClient): Promise<number> {
    const sequence = await tx.orderSequence.upsert({
      where: { period },
      create: { period, lastValue: 1 },
      update: { lastValue: { increment: 1 } },
      select: { lastValue: true },
    });
    return sequence.lastValue;
  },

  async createPendingOrder(input: CreatePendingOrderInput, tx: TransactionClient) {
    return tx.order.create({
      data: {
        orderNumber: input.orderNumber,
        user: { connect: { id: input.userId } },
        status: OrderStatus.PENDING_PAYMENT,
        subtotal: input.subtotal,
        shippingCost: input.shippingCost,
        discount: 0,
        total: input.total,
        shippingMethod: input.shippingMethod,
        shippingAddress: input.shippingAddress,
        idempotencyKey: input.idempotencyKey,
        expiresAt: input.expiresAt,
        items: { create: input.items.map(toOrderItemCreateInput) },
        payments: { create: toPaymentCreateInput(input) },
        statusHistory: { create: toInitialHistoryCreateInput(input.userId) },
      },
      select: ORDER_RESULT_SELECT,
    });
  },
};

export type OrderResultRecord =
  Awaited<ReturnType<typeof orderRepository.findByIdempotencyKey>> extends infer TResult
    ? Exclude<TResult, null>
    : never;
