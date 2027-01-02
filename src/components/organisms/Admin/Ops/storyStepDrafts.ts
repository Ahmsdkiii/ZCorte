import type { StoryStepAdminDTO, StoryStepInput } from "@/models/types/story";

export type StoryStepDraft = StoryStepInput;

export function toStoryStepDraft(step: StoryStepAdminDTO): StoryStepDraft {
  return {
    step: step.step,
    numberStr: step.numberStr,
    title: step.title,
    headline: step.headline,
    description: step.description,
    image: step.image,
    imageAlt: step.imageAlt,
  };
}

export function createEmptyStoryStepDraft(index: number, fallbackImage: string): StoryStepDraft {
  return {
    step: index,
    numberStr: String(index + 1).padStart(2, "0"),
    title: "",
    headline: "",
    description: "",
    image: fallbackImage,
    imageAlt: "",
  };
}

export function normalizeStoryStepDrafts(drafts: readonly StoryStepDraft[]): StoryStepInput[] {
  return drafts.map((draft, index) => ({ ...draft, step: index }));
}
