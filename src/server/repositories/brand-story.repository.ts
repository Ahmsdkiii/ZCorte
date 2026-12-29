import "server-only";

import { Prisma, type PrismaClient } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";
import type { StoryStepInput } from "@/models/types/story";

type BrandStoryDbClient = PrismaClient | TransactionClient;

export const STORY_STEP_SELECT = {
  id: true,
  collectionId: true,
  step: true,
  numberStr: true,
  title: true,
  headline: true,
  description: true,
  image: true,
  imageAlt: true,
  collection: { select: { slug: true } },
} satisfies Prisma.StoryStepSelect;

export type StoryStepRecord = Prisma.StoryStepGetPayload<{ select: typeof STORY_STEP_SELECT }>;

export const brandStoryRepository = {
  findSetting(db: BrandStoryDbClient = prisma) {
    return db.storeSetting.findUnique({
      where: { key: "brand_story" },
      select: { key: true, value: true },
    });
  },

  upsertSetting(
    value: Prisma.InputJsonValue,
    updatedById: string,
    db: BrandStoryDbClient = prisma
  ) {
    return db.storeSetting.upsert({
      where: { key: "brand_story" },
      update: { value, updatedById },
      create: { key: "brand_story", value, updatedById },
      select: { key: true, value: true },
    });
  },

  findCollectionIdBySlug(slug: string, db: BrandStoryDbClient = prisma) {
    return db.collection.findUnique({ where: { slug }, select: { id: true } });
  },

  findStepsByCollectionId(collectionId: string | null, db: BrandStoryDbClient = prisma) {
    return db.storyStep.findMany({
      where: { collectionId },
      orderBy: [{ step: "asc" }, { id: "asc" }],
      select: STORY_STEP_SELECT,
    });
  },

  findAllSteps(db: BrandStoryDbClient = prisma) {
    return db.storyStep.findMany({
      orderBy: [{ step: "asc" }, { id: "asc" }],
      select: STORY_STEP_SELECT,
    });
  },

  async replaceSteps(
    collectionId: string | null,
    steps: readonly StoryStepInput[],
    db: BrandStoryDbClient = prisma
  ): Promise<void> {
    await db.storyStep.deleteMany({ where: { collectionId } });
    if (steps.length === 0) return;
    await db.storyStep.createMany({
      data: steps.map((step) => ({
        collectionId,
        step: step.step,
        numberStr: step.numberStr,
        title: step.title,
        headline: step.headline,
        description: step.description,
        image: step.image,
        imageAlt: step.imageAlt,
      })),
    });
  },
};
