"use server";

import type { ActionResult } from "@/lib/action-result";
import type { BrandStoryDataDTO } from "@/models/types/brand-story";
import type { StoryStep, StoryStepScope } from "@/models/types/story";
import { toActionResult } from "@/server/lib/errors";
import { brandStoryService } from "@/server/services/brand-story.service";

export async function getBrandStoryDataAction(): Promise<ActionResult<BrandStoryDataDTO>> {
  try {
    return { ok: true, data: await brandStoryService.getStorefrontBrandStory() };
  } catch (error) {
    return toActionResult<BrandStoryDataDTO>(error);
  }
}

export async function getStoryStepsAction(
  scope: StoryStepScope
): Promise<ActionResult<StoryStep[]>> {
  try {
    return { ok: true, data: await brandStoryService.getStoryStepsByScope(scope) };
  } catch (error) {
    return toActionResult<StoryStep[]>(error);
  }
}
