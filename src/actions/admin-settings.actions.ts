"use server";

import { revalidatePath } from "next/cache";
import { AuditChannel, Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import type { AdminSettingsDataDTO } from "@/models/types/admin-ops";
import type { AdminOpsActionResult } from "@/actions/admin-inventory.actions";

const operationalSettingsSchema = z.object({
  standardRate: z.number().int().min(0, "Standard shipping rate cannot be negative."),
  expressRate: z.number().int().min(0, "Express shipping rate cannot be negative."),
  defaultLowStockThreshold: z.number().int().min(0).max(500),
});

const brandStorySchema = z.object({
  headline: z.string().trim().min(3, "Headline is required.").max(200),
  story: z.string().trim().min(10, "Brand story is required.").max(1200),
  process: z.string().trim().min(10, "Production process is required.").max(1200),
  materialsAndMakers: z.string().trim().min(10, "Materials & makers info is required.").max(1200),
});

const DEFAULT_BRAND_STORY = {
  headline: "QUIET FORM, CONSIDERED CRAFT.",
  story:
    "ZCorté is an editorial fashion platform focused on durable everyday silhouettes, transparent sizing, and purposeful layering.",
  process:
    "Every piece is developed through small-batch pattern studies, reinforced seam construction, and movement testing.",
  materialsAndMakers:
    "Crafted in collaboration with local textile workshops using technical wovens, cotton-nylon canvas, and recycled ripstop.",
};

export async function getAdminSettingsDataAction(): Promise<
  AdminOpsActionResult<AdminSettingsDataDTO>
> {
  try {
    await requireRole(Role.OWNER);

    const rows = await prisma.storeSetting.findMany({
      where: { key: { in: ["shipping_rates", "default_low_stock_threshold", "brand_story"] } },
    });

    const map = new Map(rows.map((r) => [r.key, r.value]));
    const rates = (map.get("shipping_rates") as Record<string, unknown> | undefined) ?? {};
    const thresholdRaw = map.get("default_low_stock_threshold");
    const storyRaw = (map.get("brand_story") as Record<string, unknown> | undefined) ?? {};

    return {
      success: true,
      data: {
        operational: {
          standardRate: typeof rates.standard === "number" ? rates.standard : 0,
          expressRate: typeof rates.express === "number" ? rates.express : 45000,
          defaultLowStockThreshold: typeof thresholdRaw === "number" ? thresholdRaw : 5,
        },
        brandStory: {
          headline:
            typeof storyRaw.headline === "string"
              ? storyRaw.headline
              : DEFAULT_BRAND_STORY.headline,
          story: typeof storyRaw.story === "string" ? storyRaw.story : DEFAULT_BRAND_STORY.story,
          process:
            typeof storyRaw.process === "string" ? storyRaw.process : DEFAULT_BRAND_STORY.process,
          materialsAndMakers:
            typeof storyRaw.materialsAndMakers === "string"
              ? storyRaw.materialsAndMakers
              : DEFAULT_BRAND_STORY.materialsAndMakers,
        },
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load store settings.";
    return { success: false, error: msg };
  }
}

export async function updateOperationalSettingsAction(input: {
  standardRate: number;
  expressRate: number;
  defaultLowStockThreshold: number;
}): Promise<AdminOpsActionResult> {
  try {
    const owner = await requireRole(Role.OWNER);
    const parsed = operationalSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid operational settings.",
      };
    }

    const { standardRate, expressRate, defaultLowStockThreshold } = parsed.data;

    await prisma.$transaction([
      prisma.storeSetting.upsert({
        where: { key: "shipping_rates" },
        update: {
          value: { standard: standardRate, express: expressRate },
          updatedById: owner.userId,
        },
        create: {
          key: "shipping_rates",
          value: { standard: standardRate, express: expressRate },
          updatedById: owner.userId,
        },
      }),
      prisma.storeSetting.upsert({
        where: { key: "default_low_stock_threshold" },
        update: { value: defaultLowStockThreshold, updatedById: owner.userId },
        create: {
          key: "default_low_stock_threshold",
          value: defaultLowStockThreshold,
          updatedById: owner.userId,
        },
      }),
      prisma.auditLog.create({
        data: {
          actorUserId: owner.userId,
          channel: AuditChannel.WEB,
          action: "UPDATE_OPERATIONAL_SETTINGS",
          entity: "store_settings",
          metadata: { standardRate, expressRate, defaultLowStockThreshold },
        },
      }),
    ]);

    revalidatePath("/admin/settings");
    revalidatePath("/checkout");
    return { success: true, message: "Shipping rates & stock threshold saved." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save operational settings.";
    return { success: false, error: msg };
  }
}

export async function updateBrandStoryAction(input: {
  headline: string;
  story: string;
  process: string;
  materialsAndMakers: string;
}): Promise<AdminOpsActionResult> {
  try {
    const owner = await requireRole(Role.OWNER);
    const parsed = brandStorySchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid brand story content.",
      };
    }

    await prisma.$transaction([
      prisma.storeSetting.upsert({
        where: { key: "brand_story" },
        update: { value: parsed.data, updatedById: owner.userId },
        create: { key: "brand_story", value: parsed.data, updatedById: owner.userId },
      }),
      prisma.auditLog.create({
        data: {
          actorUserId: owner.userId,
          channel: AuditChannel.WEB,
          action: "UPDATE_BRAND_STORY",
          entity: "brand_story",
          metadata: { headline: parsed.data.headline },
        },
      }),
    ]);

    revalidatePath("/");
    revalidatePath("/about");
    revalidatePath("/admin/settings");
    return {
      success: true,
      message: "Brand Story saved and immediately published to Homepage and /about.",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save Brand Story.";
    return { success: false, error: msg };
  }
}
