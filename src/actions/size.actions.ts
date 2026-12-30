"use server";

import type { ActionResult } from "@/lib/action-result";
import type { SizeRecommendationResult } from "@/models/domain/sizeRules";
import { toActionResult } from "@/server/lib/errors";
import { sizeService } from "@/server/services/size.service";
import { sizeRecommendationInputSchema } from "@/validators/size.schema";
import { toValidationErrorResult } from "@/validators/product.schema";

export async function recommendSizeAction(
  rawInput: unknown
): Promise<ActionResult<SizeRecommendationResult>> {
  const parsed = sizeRecommendationInputSchema.safeParse(rawInput);
  if (!parsed.success) return toValidationErrorResult(parsed.error, "Invalid size input.");

  try {
    return { ok: true, data: await sizeService.recommend(parsed.data) };
  } catch (error) {
    return toActionResult<SizeRecommendationResult>(error);
  }
}
