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

export interface BrandStoryDataDTO {
  headline: string;
  story: string;
  process: string;
  materialsAndMakers: string;
  craftPillars: CraftPillarDTO[];
  artisans: ArtisanPartnerDTO[];
  heroImage: string;
}
