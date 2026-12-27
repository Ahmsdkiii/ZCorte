"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { toActionResult } from "@/server/lib/errors";
import {
  archiveProduct,
  createProduct,
  updateProduct,
} from "@/server/services/admin-product.service";
import {
  adminArchiveProductInputSchema,
  adminProductInputSchema,
  type AdminProductInput,
} from "@/validators/admin-product.schema";

export interface AdminProductMutationDTO {
  id: string;
  slug: string;
  name: string;
  status: string;
}

function toMutationDTO(product: {
  id: string;
  slug: string;
  name: string;
  status: string;
}): AdminProductMutationDTO {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    status: product.status,
  };
}

function revalidateProductCatalog(): void {
  revalidatePath("/admin");
  revalidatePath("/shop");
  revalidatePath("/");
}

function validationResult<T>(
  error: Parameters<typeof adminProductInputSchema.parse>[0]
): ActionResult<T> {
  const parsed = adminProductInputSchema.safeParse(error);
  if (parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid product input." };
  }
  const fieldErrors = parsed.error.flatten().fieldErrors;
  return {
    ok: false,
    code: "VALIDATION_ERROR",
    message: "Invalid product input.",
    fieldErrors: Object.fromEntries(
      Object.entries(fieldErrors).filter((entry): entry is [string, string[]] =>
        Array.isArray(entry[1])
      )
    ),
  };
}

export async function adminCreateProductAction(
  params: unknown
): Promise<ActionResult<AdminProductMutationDTO>> {
  const parsed = adminProductInputSchema.safeParse(params);
  if (!parsed.success) return validationResult(params);

  try {
    const product = await createProduct(parsed.data);
    revalidateProductCatalog();
    return { ok: true, data: toMutationDTO(product) };
  } catch (error) {
    return toActionResult<AdminProductMutationDTO>(error);
  }
}

export async function adminUpdateProductAction(
  params: unknown
): Promise<ActionResult<AdminProductMutationDTO>> {
  const parsed = adminProductInputSchema.safeParse(params);
  if (!parsed.success) return validationResult(params);
  if (!parsed.data.id) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Product ID is required for update.",
      fieldErrors: { id: ["Product ID is required for update."] },
    };
  }

  try {
    const product = await updateProduct(parsed.data.id, parsed.data);
    revalidateProductCatalog();
    return { ok: true, data: toMutationDTO(product) };
  } catch (error) {
    return toActionResult<AdminProductMutationDTO>(error);
  }
}

export async function adminArchiveProductAction(
  params: unknown
): Promise<ActionResult<AdminProductMutationDTO>> {
  const parsed = adminArchiveProductInputSchema.safeParse(params);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid product input.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const product = await archiveProduct(parsed.data.id);
    revalidateProductCatalog();
    return { ok: true, data: toMutationDTO(product) };
  } catch (error) {
    return toActionResult<AdminProductMutationDTO>(error);
  }
}

export type { AdminProductInput };
