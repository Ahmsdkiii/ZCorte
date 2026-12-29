export const STORY_STEP_SCOPES = ["home", "tactix", "apextive", "outdoor"] as const;

export type StoryStepScope = (typeof STORY_STEP_SCOPES)[number];

export interface StoryStep {
  step: number;
  numberStr: string;
  title: string;
  headline: string;
  description: string;
  image: string;
  imageAlt: string;
}

export interface StoryStepAdminDTO extends StoryStep {
  id: string;
  collectionSlug: Exclude<StoryStepScope, "home"> | null;
}

export interface StoryStepInput {
  step: number;
  numberStr: string;
  title: string;
  headline: string;
  description: string;
  image: string;
  imageAlt: string;
}
