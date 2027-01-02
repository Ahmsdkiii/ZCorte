"use server";

import { revalidatePath } from "next/cache";

import type { CustomerAccountDataDTO } from "@/models/types/account";
import { requireUser } from "@/server/auth/guards";
import { toActionResult } from "@/server/lib/errors";
import { accountService } from "@/server/services/account.service";
import type { ActionResult } from "@/lib/action-result";
import { orderHistoryQuerySchema, profileInputSchema } from "@/validators/account.schema";

export interface AccountActionResult<T = void> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

function toAccountData(
  user: Awaited<ReturnType<typeof accountService.getProfile>>
): CustomerAccountDataDTO {
  return {
    profile: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      personalizationOptIn: user.personalizationOptIn,
      createdAt: user.createdAt.toISOString(),
    },
    addresses: user.addresses.map((address) => ({ ...address })),
    orders: [],
  };
}

export async function getAccountDataAction(): Promise<AccountActionResult<CustomerAccountDataDTO>> {
  try {
    const userId = (await requireUser()).userId;
    const [user, history] = await Promise.all([
      accountService.getProfile(userId),
      accountService.getOrderHistory(userId, { page: 1, limit: 50 }),
    ]);
    return { success: true, data: { ...toAccountData(user), orders: history.orders } };
  } catch (error) {
    const result = toActionResult<CustomerAccountDataDTO>(error);
    return result.ok
      ? { success: true, data: result.data }
      : { success: false, error: result.message };
  }
}

export async function updateProfileAction(formData: {
  name: string;
  phone?: string;
  personalizationOptIn?: boolean;
}): Promise<AccountActionResult> {
  try {
    const input = profileInputSchema.parse(formData);
    await accountService.updateProfile((await requireUser()).userId, input);
    revalidatePath("/account");
    return { success: true, message: "Profile updated successfully." };
  } catch (error) {
    const result = toActionResult(error);
    return result.ok ? { success: true } : { success: false, error: result.message };
  }
}

export async function getOrderHistoryAction(
  query: { page?: number; limit?: number } = {}
): Promise<ActionResult<Awaited<ReturnType<typeof accountService.getOrderHistory>>>> {
  try {
    const input = orderHistoryQuerySchema.parse(query);
    return {
      ok: true,
      data: await accountService.getOrderHistory((await requireUser()).userId, input),
    };
  } catch (error) {
    return toActionResult(error);
  }
}
