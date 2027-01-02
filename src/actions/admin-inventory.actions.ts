"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import type { AdminInventoryDataDTO } from "@/models/types/admin-ops";
import { toActionResult } from "@/server/lib/errors";
import { inventoryService } from "@/server/services/inventory.service";
import { inventoryAdjustmentSchema } from "@/validators/admin-inventory.schema";

export interface AdminOpsActionResult<T = void> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export async function getAdminInventoryDataAction(): Promise<ActionResult<AdminInventoryDataDTO>> {
  try {
    return { ok: true, data: await inventoryService.getAdminData() };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adjustVariantStockAction(
  input: unknown
): Promise<ActionResult<{ message: string }>> {
  const parsed = inventoryAdjustmentSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid inventory adjustment input.",
      fieldErrors: Object.fromEntries(
        Object.entries(fieldErrors).filter((entry): entry is [string, string[]] =>
          Array.isArray(entry[1])
        )
      ),
    };
  }

  try {
    await inventoryService.adjustStock(parsed.data);
    revalidatePath("/admin/inventory");
    revalidatePath("/admin");
    revalidatePath("/shop");
    return {
      ok: true,
      data: { message: "Variant stock updated and movement logged." },
    };
  } catch (error) {
    return toActionResult(error);
  }
}
