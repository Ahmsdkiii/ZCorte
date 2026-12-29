import type { StoryStep } from "./story";

export interface ArtisanPartnerDTO {
  region: string;
  specialty: string;
  material: string;
  description: string;
}

export interface CraftPillarDTO {
  num: string;
  title: string;
  description: string;
}

export interface BrandStoryContentDTO {
  headline: string;
  story: string;
  process: string;
  materialsAndMakers: string;
}

export interface BrandStoryDataDTO extends BrandStoryContentDTO {
  hasContent: boolean;
  craftPillars: CraftPillarDTO[];
  artisans: ArtisanPartnerDTO[];
  heroImage: string;
  storySteps: StoryStep[];
}
