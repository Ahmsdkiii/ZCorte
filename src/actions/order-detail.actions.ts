"use server";

import type { OrderDetailDTO } from "@/models/types/order-detail";
import { orderDetailService } from "@/server/services/order-detail.service";

export interface OrderDetailActionResult<T = void> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export async function getOrderDetailAction(
  orderNumber: string
): Promise<OrderDetailActionResult<OrderDetailDTO>> {
  try {
    const data = await orderDetailService.getOrderDetail(orderNumber);
    return { success: true, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load order details.";
    return { success: false, error: msg };
  }
}
