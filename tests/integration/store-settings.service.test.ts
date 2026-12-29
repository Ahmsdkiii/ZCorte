import { AuditChannel, Role } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { brandStoryService } from "@/server/services/brand-story.service";
import { storeSettingsService } from "@/server/services/store-settings.service";
import { restoreStoreSettings, snapshotStoreSettings } from "./helpers/store-settings";

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide database URLs directly.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for store settings integration tests.");
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { currentUser: null as AuthContext | null };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guards", () => ({
  requireRole: vi.fn(async (requiredRole: Role) => {
    if (!authState.currentUser) throw new AppError("UNAUTHENTICATED", "Authentication required.");
    if (authState.currentUser.role !== requiredRole) {
      throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
    }
    return authState.currentUser;
  }),
}));

const runPrefix = `__test_store_settings_${Date.now()}`;
const createdUserIds: string[] = [];
const createdCollectionIds: string[] = [];
let ownerId = "";

const STEP_ONE = {
  step: 0,
  numberStr: "01",
  title: "Condition",
  headline: "CONDITION.",
  description: "Every journey begins with a place.",
  image: "/images/apex/campaign-main-0.jpeg",
  imageAlt: "A traveler overlooking a vast volcanic valley.",
};

const STEP_TWO = {
  step: 1,
  numberStr: "02",
  title: "Response",
  headline: "RESPONSE.",
  description: "Readiness shapes the way you move.",
  image: "/images/apex/campaign-main-1.jpeg",
  imageAlt: "A traveler facing a steep trail under cloud.",
};

function useOwner(): void {
  authState.currentUser = {
    userId: ownerId,
    email: `${runPrefix}@test.local`,
    name: "Settings Test Owner",
    role: Role.OWNER,
  };
}

function useCustomer(): void {
  authState.currentUser = {
    userId: `${runPrefix}-customer`,
    email: `${runPrefix}-customer@test.local`,
    name: "Settings Test Customer",
    role: Role.CUSTOMER,
  };
}

async function createOwner(): Promise<void> {
  const owner = await prisma.user.create({
    data: {
      email: `${runPrefix}@test.local`,
      name: "Settings Test Owner",
      passwordHash: "test-password-hash",
      role: Role.OWNER,
    },
    select: { id: true },
  });
  ownerId = owner.id;
  createdUserIds.push(owner.id);
}

async function createCollection(slug: string): Promise<void> {
  const existing = await prisma.collection.findUnique({ where: { slug }, select: { id: true } });
  if (existing) return;
  const collection = await prisma.collection.create({
    data: {
      slug,
      name: `Settings Test ${slug}`,
      tagline: "Temporary collection",
      focus: "Testing",
      description: "Temporary collection for store settings tests.",
      accentColor: "#000000",
      heroImage: "/images/apex/campaign-main-0.jpeg",
      isActive: true,
    },
    select: { id: true },
  });
  createdCollectionIds.push(collection.id);
}

async function findCollectionId(slug: string): Promise<string | null> {
  const collection = await prisma.collection.findUnique({ where: { slug }, select: { id: true } });
  return collection?.id ?? null;
}

async function clearAuditLogs(): Promise<void> {
  await prisma.auditLog.deleteMany({ where: { actorUserId: ownerId } });
}

async function clearStorySteps(): Promise<void> {
  const tactixId = await findCollectionId("tactix");
  await prisma.storyStep.deleteMany({
    where: {
      OR: [{ collectionId: null }, ...(tactixId ? [{ collectionId: tactixId }] : [])],
    },
  });
}

let settingSnapshot: Awaited<ReturnType<typeof snapshotStoreSettings>> = [];
let stepSnapshot: Awaited<ReturnType<typeof prisma.storyStep.findMany>> = [];

describe.skipIf(process.env.NODE_ENV === "production")(
  "store settings & brand story service integration",
  () => {
    beforeAll(async () => {
      settingSnapshot = await snapshotStoreSettings();
      stepSnapshot = await prisma.storyStep.findMany();
      await createOwner();
      await createCollection("tactix");
    });

    beforeEach(async () => {
      useOwner();
      await clearAuditLogs();
      await clearStorySteps();
    });

    afterAll(async () => {
      await clearAuditLogs();
      await clearStorySteps();
      await restoreStoreSettings(settingSnapshot);
      for (const step of stepSnapshot) {
        await prisma.storyStep.create({ data: step });
      }
      if (createdCollectionIds.length > 0) {
        await prisma.collection.deleteMany({ where: { id: { in: createdCollectionIds } } });
      }
      if (createdUserIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
      await prisma.$disconnect();
    });

    it("rejects non-owner access to admin settings reads and writes", async () => {
      useCustomer();
      await expect(storeSettingsService.getOperationalSettings()).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(brandStoryService.getAdminBrandStory()).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(
        storeSettingsService.updateOperationalSettings({
          standardRate: 15_000,
          standardEta: "3–5 business days",
          expressRate: 45_000,
          expressEta: "1–2 business days",
          defaultLowStockThreshold: 5,
        })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("persists shipping rates, ETA, and low-stock threshold with an audit log", async () => {
      const saved = await storeSettingsService.updateOperationalSettings({
        standardRate: 15_000,
        standardEta: "3–5 business days",
        expressRate: 45_000,
        expressEta: "1–2 business days",
        defaultLowStockThreshold: 7,
      });

      expect(saved).toEqual({
        standardRate: 15_000,
        standardEta: "3–5 business days",
        expressRate: 45_000,
        expressEta: "1–2 business days",
        defaultLowStockThreshold: 7,
      });
      await expect(storeSettingsService.getShippingSettings()).resolves.toEqual({
        standard: 15_000,
        standardEta: "3–5 business days",
        express: 45_000,
        expressEta: "1–2 business days",
      });
      await expect(storeSettingsService.getDefaultLowStockThreshold()).resolves.toBe(7);
      await expect(storeSettingsService.getOperationalSettings()).resolves.toEqual(saved);

      const audit = await prisma.auditLog.findFirst({
        where: { actorUserId: ownerId, action: "UPDATE_OPERATIONAL_SETTINGS" },
        select: { channel: true, entity: true, metadata: true },
      });
      expect(audit).toMatchObject({
        channel: AuditChannel.WEB,
        entity: "store_settings",
        metadata: { standardRate: 15_000, defaultLowStockThreshold: 7 },
      });
    });

    it("rejects invalid operational input without writing settings", async () => {
      await expect(
        storeSettingsService.updateOperationalSettings({
          standardRate: -1,
          standardEta: "3–5 business days",
          expressRate: 45_000,
          expressEta: "1–2 business days",
          defaultLowStockThreshold: 5,
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      expect(await prisma.auditLog.count({ where: { actorUserId: ownerId } })).toBe(0);
    });

    it("saves brand story content and returns an empty storefront version when cleared", async () => {
      await brandStoryService.updateBrandStory({
        headline: "QUIET FORM, CONSIDERED CRAFT.",
        story: "ZCorté builds durable everyday silhouettes with local makers.",
        process: "Every piece passes pattern studies and seam testing.",
        materialsAndMakers: "Crafted with Indonesian textile artisans in Java.",
      });

      const populated = await brandStoryService.getStorefrontBrandStory();
      expect(populated.hasContent).toBe(true);
      expect(populated.headline).toBe("QUIET FORM, CONSIDERED CRAFT.");
      expect(populated.craftPillars.length).toBeGreaterThan(0);

      await brandStoryService.updateBrandStory({
        headline: "",
        story: "",
        process: "",
        materialsAndMakers: "",
      });

      const cleared = await brandStoryService.getStorefrontBrandStory();
      expect(cleared.hasContent).toBe(false);
      expect(cleared.headline.length).toBeGreaterThan(0);
    });

    it("rejects partially filled brand story content", async () => {
      await expect(
        brandStoryService.updateBrandStory({
          headline: "QUIET FORM",
          story: "",
          process: "",
          materialsAndMakers: "",
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    });

    it("replaces story steps per scope in order and clears them when empty", async () => {
      await brandStoryService.saveStorySteps({ scope: "home", steps: [STEP_TWO, STEP_ONE] });

      const home = await brandStoryService.getStorefrontBrandStory();
      expect(home.storySteps.map((step) => step.numberStr)).toEqual(["01", "02"]);

      await brandStoryService.saveStorySteps({ scope: "home", steps: [] });
      const cleared = await brandStoryService.getStorefrontBrandStory();
      expect(cleared.storySteps).toHaveLength(0);

      await brandStoryService.saveStorySteps({ scope: "tactix", steps: [STEP_ONE] });
      const admin = await brandStoryService.getAdminBrandStory();
      expect(admin.storySteps.tactix).toHaveLength(1);
      expect(admin.storySteps.tactix[0]).toMatchObject({
        numberStr: "01",
        collectionSlug: "tactix",
      });
      expect(admin.storySteps.home).toHaveLength(0);

      const audit = await prisma.auditLog.findFirst({
        where: { actorUserId: ownerId, action: "UPDATE_STORY_STEPS" },
        orderBy: { createdAt: "desc" },
        select: { entity: true, metadata: true },
      });
      expect(audit).toMatchObject({ entity: "story_steps", metadata: { scope: "tactix" } });
    });

    it("rejects duplicate story step indexes and unregistered images", async () => {
      await expect(
        brandStoryService.saveStorySteps({
          scope: "home",
          steps: [STEP_ONE, { ...STEP_ONE, numberStr: "02" }],
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      await expect(
        brandStoryService.saveStorySteps({
          scope: "home",
          steps: [{ ...STEP_ONE, image: "/images/unknown.jpeg" }],
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      expect(await prisma.storyStep.count({ where: { collectionId: null } })).toBe(0);
    });
  }
);
