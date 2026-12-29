"use server";

import { revalidatePath, updateTag } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import type { AdminSettingsDataDTO, OperationalSettingsDTO } from "@/models/types/admin-ops";
import type { BrandStoryContentDTO } from "@/models/types/brand-story";
import { STORY_STEP_SCOPES, type StoryStepScope } from "@/models/types/story";
import { toActionResult } from "@/server/lib/errors";
import { brandStoryService } from "@/server/services/brand-story.service";
import { storeSettingsService } from "@/server/services/store-settings.service";

function revalidateBrandStoryPages(scope?: StoryStepScope): void {
  updateTag("brand-story");
  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/admin/settings");
  if (scope && scope !== "home") revalidatePath(`/collections/${scope}`);
  if (!scope) {
    for (const item of STORY_STEP_SCOPES) {
      if (item !== "home") revalidatePath(`/collections/${item}`);
    }
  }
}

export async function getAdminSettingsDataAction(): Promise<ActionResult<AdminSettingsDataDTO>> {
  try {
    const [operational, brandStory] = await Promise.all([
      storeSettingsService.getOperationalSettings(),
      brandStoryService.getAdminBrandStory(),
    ]);
    return {
      ok: true,
      data: {
        operational,
        brandStory: brandStory.content,
        storySteps: brandStory.storySteps,
      },
    };
  } catch (error) {
    return toActionResult<AdminSettingsDataDTO>(error);
  }
}

export async function updateOperationalSettingsAction(
  input: unknown
): Promise<ActionResult<OperationalSettingsDTO>> {
  try {
    const data = await storeSettingsService.updateOperationalSettings(input);
    updateTag("store-settings");
    revalidatePath("/admin/settings");
    revalidatePath("/checkout");
    revalidatePath("/admin");
    return { ok: true, data };
  } catch (error) {
    return toActionResult<OperationalSettingsDTO>(error);
  }
}

export async function updateBrandStoryAction(
  input: unknown
): Promise<ActionResult<BrandStoryContentDTO>> {
  try {
    const data = await brandStoryService.updateBrandStory(input);
    revalidateBrandStoryPages();
    return { ok: true, data };
  } catch (error) {
    return toActionResult<BrandStoryContentDTO>(error);
  }
}

export async function saveStoryStepsAction(
  input: unknown
): Promise<ActionResult<{ scope: StoryStepScope; count: number }>> {
  try {
    const data = await brandStoryService.saveStorySteps(input);
    revalidateBrandStoryPages(data.scope);
    return { ok: true, data };
  } catch (error) {
    return toActionResult<{ scope: StoryStepScope; count: number }>(error);
  }
}
