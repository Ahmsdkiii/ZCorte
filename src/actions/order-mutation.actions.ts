"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { toActionResult } from "@/server/lib/errors";
import {
  paymentService,
  type PaymentInstruction,
  type PaymentStateResult,
} from "@/server/services/payment.service";

export async function simulatePaymentAction(
  input: unknown
): Promise<ActionResult<PaymentStateResult>> {
  try {
    const data = await paymentService.simulatePayment(input);
    revalidatePath("/account");
    revalidatePath(`/account/orders/${data.orderNumber}`);
    revalidatePath("/admin");
    return { ok: true, data };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function retryPaymentAction(
  input: unknown
): Promise<ActionResult<{ orderNumber: string; paymentInstruction: PaymentInstruction }>> {
  try {
    const data = await paymentService.retryPayment(input);
    revalidatePath("/account");
    revalidatePath(`/account/orders/${data.orderNumber}`);
    revalidatePath("/admin");
    return { ok: true, data };
  } catch (error) {
    return toActionResult(error);
  }
}
