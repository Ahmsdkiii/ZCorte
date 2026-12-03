"use server";

import type { ActionResult } from "@/lib/action-result";
import type { ProductCatalogResult } from "@/models/types/product";
import { toActionResult } from "@/server/lib/errors";
import { productService } from "@/server/services/product.service";
import { productCatalogQuerySchema, toValidationErrorResult } from "@/validators/product.schema";

export async function queryProductsAction(
  rawInput: unknown
): Promise<ActionResult<ProductCatalogResult>> {
  const parsed = productCatalogQuerySchema.safeParse(rawInput);
  if (!parsed.success) {
    return toValidationErrorResult(parsed.error, "Invalid catalog query.");
  }

  try {
    const data = await productService.queryCatalogProducts(parsed.data);
    return { ok: true, data };
  } catch (error) {
    return toActionResult<ProductCatalogResult>(error);
  }
}
