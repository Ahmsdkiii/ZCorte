import { z } from "zod";

import { STORY_STEP_SCOPES, type StoryStepInput, type StoryStepScope } from "@/models/types/story";
import { isRegisteredProductAsset } from "@/models/data/productAssets";

const MAX_SHIPPING_RATE_IDR = 100_000_000;
const MAX_LOW_STOCK_THRESHOLD = 500;
const MAX_BRAND_STORY_SECTION_LENGTH = 1200;
const MAX_STORY_STEPS = 12;
const MAX_STORY_STEP_INDEX = 50;
const NUMBER_STR_REGEX = /^\d{2}$/;

const etaSchema = z
  .string({ message: "ETA is required." })
  .trim()
  .min(3, "ETA must be at least 3 characters.")
  .max(80, "ETA must be at most 80 characters.");

const shippingRateSchema = z
  .number({ message: "Shipping rate is required." })
  .int("Shipping rate must be a whole number.")
  .min(0, "Shipping rate cannot be negative.")
  .max(MAX_SHIPPING_RATE_IDR, "Shipping rate is too large.");

const lowStockThresholdSchema = z
  .number({ message: "Low-stock threshold is required." })
  .int("Low-stock threshold must be a whole number.")
  .min(0, "Low-stock threshold cannot be negative.")
  .max(MAX_LOW_STOCK_THRESHOLD, "Low-stock threshold must be at most 500.");

export const shippingSettingsSchema = z
  .object({
    standard: shippingRateSchema,
    standardEta: etaSchema,
    express: shippingRateSchema,
    expressEta: etaSchema,
  })
  .strict();

export type ShippingSettingsInput = z.infer<typeof shippingSettingsSchema>;

export const operationalSettingsInputSchema = z
  .union([
    z
      .object({
        standard: shippingRateSchema,
        standardEta: etaSchema,
        express: shippingRateSchema,
        expressEta: etaSchema,
        defaultLowStockThreshold: lowStockThresholdSchema,
      })
      .strict(),
    z
      .object({
        standardRate: shippingRateSchema,
        standardEta: etaSchema,
        expressRate: shippingRateSchema,
        expressEta: etaSchema,
        defaultLowStockThreshold: lowStockThresholdSchema,
      })
      .strict(),
  ])
  .transform((value) => {
    if ("standard" in value) {
      return {
        standardRate: value.standard,
        standardEta: value.standardEta,
        expressRate: value.express,
        expressEta: value.expressEta,
        defaultLowStockThreshold: value.defaultLowStockThreshold,
      };
    }
    return {
      standardRate: value.standardRate,
      standardEta: value.standardEta,
      expressRate: value.expressRate,
      expressEta: value.expressEta,
      defaultLowStockThreshold: value.defaultLowStockThreshold,
    };
  });

export type OperationalSettingsInput = z.infer<typeof operationalSettingsInputSchema>;

const brandStoryFieldsSchema = z
  .object({
    headline: z
      .string({ message: "Headline is required." })
      .trim()
      .max(200, "Headline must be at most 200 characters."),
    story: z
      .string({ message: "Brand story is required." })
      .trim()
      .max(MAX_BRAND_STORY_SECTION_LENGTH, "Brand story must be at most 1200 characters."),
    process: z
      .string({ message: "Production process is required." })
      .trim()
      .max(MAX_BRAND_STORY_SECTION_LENGTH, "Production process must be at most 1200 characters."),
    materialsAndMakers: z
      .string({ message: "Materials & makers info is required." })
      .trim()
      .max(
        MAX_BRAND_STORY_SECTION_LENGTH,
        "Materials & makers info must be at most 1200 characters."
      ),
  })
  .strict();

export const brandStoryInputSchema = brandStoryFieldsSchema.superRefine((value, context) => {
  const fields = [value.headline, value.story, value.process, value.materialsAndMakers];
  if (fields.every((field) => field.length === 0)) return;

  if (value.headline.length < 3) {
    context.addIssue({
      code: "custom",
      path: ["headline"],
      message: "Headline must be at least 3 characters.",
    });
  }
  const sections: Array<[keyof typeof value, number, string]> = [
    ["story", 10, "Brand story must be at least 10 characters."],
    ["process", 10, "Production process must be at least 10 characters."],
    ["materialsAndMakers", 10, "Materials & makers info must be at least 10 characters."],
  ];
  for (const [field, minLength, message] of sections) {
    if (value[field].length < minLength) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  }
});

export type BrandStoryInput = z.infer<typeof brandStoryInputSchema>;

export const storyStepInputSchema = z
  .object({
    step: z
      .number({ message: "Step index is required." })
      .int("Step index must be a whole number.")
      .min(0, "Step index cannot be negative.")
      .max(MAX_STORY_STEP_INDEX, "Step index is too large."),
    numberStr: z
      .string({ message: "Step number is required." })
      .trim()
      .regex(NUMBER_STR_REGEX, "Step number must be two digits, e.g. 01."),
    title: z.string({ message: "Title is required." }).trim().min(1, "Title is required.").max(80),
    headline: z
      .string({ message: "Headline is required." })
      .trim()
      .min(1, "Headline is required.")
      .max(160),
    description: z
      .string({ message: "Description is required." })
      .trim()
      .min(1, "Description is required.")
      .max(MAX_BRAND_STORY_SECTION_LENGTH),
    image: z
      .string({ message: "Image path is required." })
      .trim()
      .refine(isRegisteredProductAsset, "Image asset is not registered."),
    imageAlt: z
      .string({ message: "Image alt text is required." })
      .trim()
      .min(3, "Image alt text is required.")
      .max(200, "Image alt text must be at most 200 characters."),
  })
  .strict();

export const storyStepScopeSchema = z.enum(STORY_STEP_SCOPES);

export const saveStoryStepsInputSchema = z
  .object({
    scope: storyStepScopeSchema,
    steps: z
      .array(storyStepInputSchema)
      .max(MAX_STORY_STEPS, `A story can have at most ${MAX_STORY_STEPS} steps.`)
      .refine((steps) => new Set(steps.map((item) => item.step)).size === steps.length, {
        message: "Step indexes must be unique within a story.",
      }),
  })
  .strict();

export type SaveStoryStepsInput = {
  scope: StoryStepScope;
  steps: StoryStepInput[];
};
