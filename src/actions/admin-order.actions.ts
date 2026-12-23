"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import type { AdminOrderDTO, AdminOrderListDTO } from "@/models/types/admin";
import { toActionResult } from "@/server/lib/errors";
import { adminOrderService } from "@/server/services/admin-order.service";

export async function adminListOrdersAction(
  input: unknown
): Promise<ActionResult<AdminOrderListDTO>> {
  try {
    return { ok: true, data: await adminOrderService.list(input) };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adminUpdateOrderStatusAction(
  input: unknown
): Promise<ActionResult<AdminOrderDTO>> {
  try {
    const data = await adminOrderService.updateStatus(input);
    revalidatePath("/admin");
    revalidatePath("/account");
    revalidatePath(`/account/orders/${data.orderNumber}`);
    return { ok: true, data };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adminExpireOrdersNowAction(): Promise<
  ActionResult<{ expiredCount: number }>
> {
  try {
    const data = await adminOrderService.expireOverdue();
    revalidatePath("/admin");
    revalidatePath("/account");
    return { ok: true, data };
  } catch (error) {
    return toActionResult(error);
  }
}
