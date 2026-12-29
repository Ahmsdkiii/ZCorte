import "server-only";

import { OrderActorType, OrderStatus, Role } from "@prisma/client";
import { z } from "zod";

import { requireRole } from "@/server/auth/guards";
import { withTransaction } from "@/server/db/transaction";
import type { AdminOrderDTO } from "@/models/types/admin";
import { auditRepository } from "@/server/repositories/audit.repository";
import { AppError } from "@/server/lib/errors";
import {
  adminOrderRepository,
  type AdminOrderRecord,
  type AdminUpdatedOrderRecord,
} from "@/server/repositories/admin-order.repository";
import { orderRepository } from "@/server/repositories/order.repository";
import { orderLifecycleService } from "@/server/services/order-lifecycle.service";
import {
  adminOrderListInputSchema,
  adminOrderStatusInputSchema,
  type AdminOrderListInput,
  type AdminOrderStatusInput,
} from "@/validators/admin-order.schema";

const NEXT_STATUS: Readonly<Partial<Record<OrderStatus, OrderStatus>>> = {
  [OrderStatus.PAID]: OrderStatus.PROCESSING,
  [OrderStatus.PROCESSING]: OrderStatus.SHIPPED,
  [OrderStatus.SHIPPED]: OrderStatus.COMPLETED,
};

function throwValidationError(error: z.ZodError): never {
  const fieldErrors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(error.flatten().fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) fieldErrors[field] = messages;
  }
  throw new AppError("VALIDATION_ERROR", error.issues[0]?.message ?? "Invalid admin order input.", {
    ...(Object.keys(fieldErrors).length ? { fieldErrors } : {}),
  });
}

function parseListInput(rawInput: unknown): AdminOrderListInput {
  const parsed = adminOrderListInputSchema.safeParse(rawInput ?? {});
  if (!parsed.success) return throwValidationError(parsed.error);
  if (!parsed.data.to) return parsed.data;
  const to = new Date(parsed.data.to);
  to.setUTCHours(23, 59, 59, 999);
  return { ...parsed.data, to };
}

function parseStatusInput(rawInput: unknown): AdminOrderStatusInput {
  const parsed = adminOrderStatusInputSchema.safeParse(rawInput);
  if (parsed.success) return parsed.data;
  return throwValidationError(parsed.error);
}

function toDto(order: AdminOrderRecord | AdminUpdatedOrderRecord): AdminOrderDTO {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.user.name ?? "Customer",
    customerEmail: order.user.email,
    status: order.status,
    total: order.total,
    shippingCourier: order.shippingCourier,
    trackingNumber: order.trackingNumber,
    itemCount: order._count.items,
    createdAt: order.createdAt.toISOString(),
  };
}

function assertTransition(fromStatus: OrderStatus, toStatus: OrderStatus): void {
  if (NEXT_STATUS[fromStatus] === toStatus) return;
  throw new AppError("INVALID_STATE_TRANSITION", "This order status transition is not allowed.");
}

function getShipment(input: AdminOrderStatusInput): { courier: string; trackingNo: string } {
  const courier = input.courier?.trim();
  const trackingNo = input.trackingNo?.trim();
  if (courier && trackingNo) return { courier, trackingNo };
  throw new AppError(
    "VALIDATION_ERROR",
    "Courier and tracking number are required before shipping.",
    {
      fieldErrors: {
        ...(!courier ? { courier: ["Courier is required before shipping."] } : {}),
        ...(!trackingNo ? { trackingNo: ["Tracking number is required before shipping."] } : {}),
      },
    }
  );
}

async function expireAllDueOrders(): Promise<{ expiredCount: number }> {
  let expiredCount = 0;
  while (true) {
    const result = await orderLifecycleService.expireDueOrders();
    expiredCount += result.expiredCount;
    if (result.expiredCount === 0) return { expiredCount };
  }
}

export const adminOrderService = {
  async list(
    rawInput: unknown
  ): Promise<{ orders: AdminOrderDTO[]; total: number; page: number; limit: number }> {
    await requireRole(Role.OWNER);
    const input = parseListInput(rawInput);
    const result = await adminOrderRepository.list(input);
    return {
      orders: result.orders.map(toDto),
      total: result.total,
      page: input.page,
      limit: input.limit,
    };
  },

  async updateStatus(rawInput: unknown): Promise<AdminOrderDTO> {
    const owner = await requireRole(Role.OWNER);
    const input = parseStatusInput(rawInput);
    return withTransaction(async (tx) => {
      const order = await adminOrderRepository.findForStatusUpdate(input.orderId, tx);
      if (!order) throw new AppError("NOT_FOUND", "Order not found.");
      assertTransition(order.status, input.toStatus);
      const shipment = input.toStatus === OrderStatus.SHIPPED ? getShipment(input) : null;
      const updated = await adminOrderRepository.updateStatus(
        {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: input.toStatus,
          ...(shipment
            ? { shippingCourier: shipment.courier, trackingNumber: shipment.trackingNo }
            : {}),
        },
        tx
      );
      if (updated.count !== 1) {
        throw new AppError(
          "INVALID_STATE_TRANSITION",
          "This order status transition is not allowed."
        );
      }
      await orderRepository.createStatusHistory(
        {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: input.toStatus,
          actorUserId: owner.userId,
          actorType: OrderActorType.OWNER,
          reason: input.reason ?? `Order moved to ${input.toStatus.replaceAll("_", " ")}.`,
        },
        tx
      );
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "ORDER_STATUS_UPDATED",
          entity: order.orderNumber,
          metadata: {
            fromStatus: order.status,
            toStatus: input.toStatus,
            ...(shipment ? { courier: shipment.courier, trackingNumber: shipment.trackingNo } : {}),
          },
        },
        tx
      );
      const saved = await adminOrderRepository.findById(order.id, tx);
      if (!saved) throw new AppError("NOT_FOUND", "Order not found.");
      return toDto(saved);
    });
  },

  async expireOverdue(): Promise<{ expiredCount: number }> {
    const owner = await requireRole(Role.OWNER);
    const result = await expireAllDueOrders();
    if (result.expiredCount > 0) {
      await auditRepository.createWebLog({
        actorUserId: owner.userId,
        action: "ORDERS_EXPIRED",
        entity: "Order",
        metadata: { expiredCount: result.expiredCount },
      });
    }
    return result;
  },
};
