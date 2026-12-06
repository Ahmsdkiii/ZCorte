"use server";

import { prisma } from "@/server/db/prisma";
import type { BrandStoryDataDTO } from "@/models/types/brand-story";

const DEFAULT_BRAND_STORY: BrandStoryDataDTO = {
  headline: "QUIET FORM, CONSIDERED CRAFT.",
  story:
    "ZCorté is an editorial technical-wear label born from the tension between urban routine and untamed terrain. We construct articulated silhouettes with quiet forms, unbranded restraint, and functional utility.",
  process:
    "Every garment begins with modular ergonomic block patterns. We produce in small iterative batches, reinforcing high-stress points with bar-tack anchors, bounded seam allowances, and real-world movement trials.",
  materialsAndMakers:
    "We partner directly with specialized textile workshops in West and Central Java. Together, we combine high-density cotton-nylon canvas, breathable stretch ripstop, and durable hardware to support longevity over rapid turnover.",
  craftPillars: [
    {
      num: "01",
      title: "ERGONOMIC ARCHITECTURE",
      description:
        "Pattern cuts built around human body movement, gusseted underarms, and articulated knee darting.",
    },
    {
      num: "02",
      title: "SMALL-BATCH PRODUCTION",
      description:
        "Limited production batches to minimize material excess and ensure meticulous stitch-per-inch quality.",
    },
    {
      num: "03",
      title: "LOCAL MAKER COLLABORATIVE",
      description:
        "Collaborating with generational Indonesian garment artisans who uphold technical tailoring integrity.",
    },
  ],
  artisans: [
    {
      region: "Bandung, West Java",
      specialty: "Technical Outerwear & Seam Sealing",
      material: "3-Layer Laminated Shells & Weather-Resistant Ripstop",
      description:
        "Master tailors specializing in bonded zippers and taped seam execution for all-weather utility.",
    },
    {
      region: "Surakarta, Central Java",
      specialty: "Heavyweight Canvas & Structured Wovens",
      material: "High-Density Cotton-Nylon Canvas & Twill",
      description:
        "Artisans preserving heritage weaving techniques merged with reinforced utility construction.",
    },
    {
      region: "Pekalongan, Central Java",
      specialty: "Botanical & Low-Impact Garment Dyes",
      material: "Natural Mineral & Indigo Organic Pigments",
      description:
        "Craftspeople achieving rich, muted earthy undertones without harsh industrial water waste.",
    },
  ],
  heroImage: "/images/apex/premise.jpeg",
};

export async function getBrandStoryDataAction(): Promise<{
  success: boolean;
  data: BrandStoryDataDTO;
}> {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { key: "brand_story" },
    });

    if (!setting || !setting.value || typeof setting.value !== "object") {
      return { success: true, data: DEFAULT_BRAND_STORY };
    }

    const val = setting.value as Record<string, unknown>;

    const data: BrandStoryDataDTO = {
      headline: typeof val.headline === "string" ? val.headline : DEFAULT_BRAND_STORY.headline,
      story: typeof val.story === "string" ? val.story : DEFAULT_BRAND_STORY.story,
      process: typeof val.process === "string" ? val.process : DEFAULT_BRAND_STORY.process,
      materialsAndMakers:
        typeof val.materialsAndMakers === "string"
          ? val.materialsAndMakers
          : DEFAULT_BRAND_STORY.materialsAndMakers,
      craftPillars: DEFAULT_BRAND_STORY.craftPillars,
      artisans: DEFAULT_BRAND_STORY.artisans,
      heroImage: DEFAULT_BRAND_STORY.heroImage,
    };

    return { success: true, data };
  } catch {
    return { success: true, data: DEFAULT_BRAND_STORY };
  }
}
