import type { BrandStoryContentDTO } from "../types/brand-story";

export function parseBrandStoryContent(value: unknown): BrandStoryContentDTO {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    headline: typeof raw.headline === "string" ? raw.headline : "",
    story: typeof raw.story === "string" ? raw.story : "",
    process: typeof raw.process === "string" ? raw.process : "",
    materialsAndMakers: typeof raw.materialsAndMakers === "string" ? raw.materialsAndMakers : "",
  };
}

export function hasBrandStoryContent(content: BrandStoryContentDTO): boolean {
  return Boolean(
    content.headline.trim() &&
    content.story.trim() &&
    content.process.trim() &&
    content.materialsAndMakers.trim()
  );
}

export function isEmptyBrandStoryInput(content: BrandStoryContentDTO): boolean {
  return (
    content.headline.trim().length === 0 &&
    content.story.trim().length === 0 &&
    content.process.trim().length === 0 &&
    content.materialsAndMakers.trim().length === 0
  );
}
