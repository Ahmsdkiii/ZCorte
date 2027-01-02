"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/server/auth/guards";
import { toActionResult } from "@/server/lib/errors";
import { addressService } from "@/server/services/address.service";
import {
  addressIdSchema,
  addressInputSchema,
  updateAddressInputSchema,
} from "@/validators/account.schema";
import type { AddressInput, UpdateAddressInput } from "@/validators/account.schema";
import type { ActionResult } from "@/lib/action-result";

export async function createAddressAction(data: AddressInput): Promise<ActionResult<void>> {
  try {
    const input = addressInputSchema.parse(data);
    await addressService.create((await requireUser()).userId, input);
    revalidatePath("/account");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function updateAddressAction(data: UpdateAddressInput): Promise<ActionResult<void>> {
  try {
    const input = updateAddressInputSchema.parse(data);
    await addressService.update((await requireUser()).userId, input);
    revalidatePath("/account");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function setDefaultAddressAction(addressId: string): Promise<ActionResult<void>> {
  try {
    const input = addressIdSchema.parse({ addressId });
    await addressService.setDefault((await requireUser()).userId, input.addressId);
    revalidatePath("/account");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function deleteAddressAction(addressId: string): Promise<ActionResult<void>> {
  try {
    const input = addressIdSchema.parse({ addressId });
    await addressService.remove((await requireUser()).userId, input.addressId);
    revalidatePath("/account");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}
