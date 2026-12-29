import "server-only";

import { Role } from "@prisma/client";

import {
  ABOUT_SHORT_ABOUT_COPY,
  BRAND_STORY_PRESENTATION,
} from "@/models/data/brandStoryPresentation";
import {
  hasBrandStoryContent,
  isEmptyBrandStoryInput,
  parseBrandStoryContent,
} from "@/models/domain/brandStoryRules";
import type { BrandStoryContentDTO, BrandStoryDataDTO } from "@/models/types/brand-story";
import type { StoryStep, StoryStepAdminDTO, StoryStepScope } from "@/models/types/story";
import { requireRole } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { AppError } from "@/server/lib/errors";
import { parseOrThrow } from "@/server/lib/zod-validation";
import { auditRepository } from "@/server/repositories/audit.repository";
import {
  brandStoryRepository,
  type StoryStepRecord,
} from "@/server/repositories/brand-story.repository";
import {
  brandStoryInputSchema,
  saveStoryStepsInputSchema,
  type BrandStoryInput,
  type SaveStoryStepsInput,
} from "@/validators/store-settings.schema";

function parseBrandStoryInput(rawInput: unknown): BrandStoryInput {
  return parseOrThrow(brandStoryInputSchema, rawInput, "Invalid brand story input.");
}

function parseStoryStepsInput(rawInput: unknown): SaveStoryStepsInput {
  return parseOrThrow(saveStoryStepsInputSchema, rawInput, "Invalid story steps input.");
}

function toStoryStep(record: StoryStepRecord): StoryStep {
  return {
    step: record.step,
    numberStr: record.numberStr,
    title: record.title,
    headline: record.headline,
    description: record.description,
    image: record.image,
    imageAlt: record.imageAlt,
  };
}

function parseCollectionScope(slug: string | undefined): Exclude<StoryStepScope, "home"> | null {
  return slug === "tactix" || slug === "apextive" || slug === "outdoor" ? slug : null;
}

function toStoryStepAdminDTO(record: StoryStepRecord): StoryStepAdminDTO {
  return {
    id: record.id,
    collectionSlug: parseCollectionScope(record.collection?.slug),
    ...toStoryStep(record),
  };
}

async function resolveCollectionId(
  scope: StoryStepScope,
  db?: TransactionClient
): Promise<string | null> {
  if (scope === "home") return null;
  const collection = await brandStoryRepository.findCollectionIdBySlug(scope, db);
  if (!collection) throw new AppError("NOT_FOUND", "Collection not found.");
  return collection.id;
}

function groupAdminSteps(records: StoryStepRecord[]): Record<StoryStepScope, StoryStepAdminDTO[]> {
  const grouped: Record<StoryStepScope, StoryStepAdminDTO[]> = {
    home: [],
    tactix: [],
    apextive: [],
    outdoor: [],
  };
  for (const record of records) {
    const slug = parseCollectionScope(record.collection?.slug);
    if (slug) {
      grouped[slug].push(toStoryStepAdminDTO(record));
    } else if (record.collectionId === null) {
      grouped.home.push(toStoryStepAdminDTO(record));
    }
  }
  return grouped;
}

export const brandStoryService = {
  async getAdminBrandStory(): Promise<{
    content: BrandStoryContentDTO;
    storySteps: Record<StoryStepScope, StoryStepAdminDTO[]>;
  }> {
    await requireRole(Role.OWNER);
    const [setting, allSteps] = await Promise.all([
      brandStoryRepository.findSetting(),
      brandStoryRepository.findAllSteps(),
    ]);

    return {
      content: parseBrandStoryContent(setting?.value),
      storySteps: groupAdminSteps(allSteps),
    };
  },

  async getStorefrontBrandStory(): Promise<BrandStoryDataDTO> {
    const [setting, steps] = await Promise.all([
      brandStoryRepository.findSetting(),
      brandStoryRepository.findStepsByCollectionId(null),
    ]);
    const stored = parseBrandStoryContent(setting?.value);
    const hasContent = hasBrandStoryContent(stored);

    return {
      ...(hasContent ? stored : ABOUT_SHORT_ABOUT_COPY),
      hasContent,
      ...BRAND_STORY_PRESENTATION,
      storySteps: steps.map(toStoryStep),
    };
  },

  async getStoryStepsByScope(scope: StoryStepScope): Promise<StoryStep[]> {
    const collectionId = await resolveCollectionId(scope);
    const steps = await brandStoryRepository.findStepsByCollectionId(collectionId);
    return steps.map(toStoryStep);
  },

  async updateBrandStory(rawInput: unknown): Promise<BrandStoryContentDTO> {
    const owner = await requireRole(Role.OWNER);
    const input = parseBrandStoryInput(rawInput);
    if (!isEmptyBrandStoryInput(input) && !hasBrandStoryContent(input)) {
      throw new AppError("VALIDATION_ERROR", "Complete all brand story sections or clear them.");
    }

    await withTransaction(async (tx) => {
      await brandStoryRepository.upsertSetting(input, owner.userId, tx);
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "UPDATE_BRAND_STORY",
          entity: "brand_story",
          metadata: { headline: input.headline, empty: isEmptyBrandStoryInput(input) },
        },
        tx
      );
    });

    return input;
  },

  async saveStorySteps(rawInput: unknown): Promise<{ scope: StoryStepScope; count: number }> {
    const owner = await requireRole(Role.OWNER);
    const input = parseStoryStepsInput(rawInput);

    await withTransaction(async (tx) => {
      const collectionId = await resolveCollectionId(input.scope, tx);
      await brandStoryRepository.replaceSteps(collectionId, input.steps, tx);
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "UPDATE_STORY_STEPS",
          entity: "story_steps",
          metadata: { scope: input.scope, count: input.steps.length },
        },
        tx
      );
    });

    return { scope: input.scope, count: input.steps.length };
  },
};
