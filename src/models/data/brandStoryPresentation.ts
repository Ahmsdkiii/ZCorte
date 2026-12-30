import type { BrandStoryDataDTO } from "../types/brand-story";

type BrandStoryPresentation = Pick<BrandStoryDataDTO, "craftPillars" | "artisans" | "heroImage">;

export const BRAND_STORY_PRESENTATION: BrandStoryPresentation = {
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

export const ABOUT_SHORT_ABOUT_COPY = {
  headline: "QUIET FORM, CONSIDERED CRAFT.",
  story:
    "ZCorté is an editorial technical-wear label built in Indonesia with small-batch production and transparent local maker partnerships.",
  process:
    "Every piece is developed through iterative pattern studies, reinforced seam construction, and movement testing.",
  materialsAndMakers:
    "Crafted in direct partnership with Indonesian textile artisans in West and Central Java.",
} as const;
