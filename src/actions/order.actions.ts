"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { toActionResult } from "@/server/lib/errors";
import { orderService, type PlaceOrderResult } from "@/server/services/order.service";

export async function placeOrderAction(input: unknown): Promise<ActionResult<PlaceOrderResult>> {
  try {
    const data = await orderService.placeOrder(input);
    revalidatePath("/checkout");
    revalidatePath("/account");
    revalidatePath(`/account/orders/${data.orderNumber}`);
    revalidatePath("/admin");
    return { ok: true, data };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function cancelMyOrderAction(
  input: unknown
): Promise<ActionResult<{ orderNumber: string; status: "CANCELLED" }>> {
  try {
    const data = await orderService.cancelMyOrder(input);
    revalidatePath("/account");
    revalidatePath(`/account/orders/${data.orderNumber}`);
    revalidatePath("/admin");
    return { ok: true, data };
  } catch (error) {
    return toActionResult(error);
  }
}
