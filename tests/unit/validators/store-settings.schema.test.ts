import { describe, expect, it } from "vitest";

import {
  brandStoryInputSchema,
  operationalSettingsInputSchema,
  saveStoryStepsInputSchema,
  shippingSettingsSchema,
} from "@/validators/store-settings.schema";

const validOperational = {
  standardRate: 15_000,
  standardEta: "3–5 business days",
  expressRate: 45_000,
  expressEta: "1–2 business days",
  defaultLowStockThreshold: 5,
};

const validStoryStep = {
  step: 0,
  numberStr: "01",
  title: "Condition",
  headline: "CONDITION.",
  description: "Every journey begins with a place.",
  image: "/images/apex/campaign-main-0.jpeg",
  imageAlt: "A traveler overlooking a vast volcanic valley.",
};

describe("store settings validators", () => {
  it("accepts canonical and legacy operational input shapes", () => {
    const legacy = operationalSettingsInputSchema.safeParse(validOperational);
    expect(legacy.success).toBe(true);
    if (legacy.success) expect(legacy.data).toEqual(validOperational);

    const canonical = operationalSettingsInputSchema.safeParse({
      standard: 15_000,
      standardEta: "3–5 business days",
      express: 45_000,
      expressEta: "1–2 business days",
      defaultLowStockThreshold: 5,
    });
    expect(canonical.success).toBe(true);
    if (canonical.success) expect(canonical.data).toEqual(validOperational);
  });

  it("rejects negative rates, blank ETA, and unknown operational fields", () => {
    expect(
      operationalSettingsInputSchema.safeParse({ ...validOperational, standardRate: -1 }).success
    ).toBe(false);
    expect(
      operationalSettingsInputSchema.safeParse({ ...validOperational, expressEta: " " }).success
    ).toBe(false);
    expect(
      operationalSettingsInputSchema.safeParse({ ...validOperational, unknown: true }).success
    ).toBe(false);
    expect(shippingSettingsSchema.safeParse({ standard: 0 }).success).toBe(false);
  });

  it("rejects brand story sections over 1200 characters", () => {
    const tooLong = "a".repeat(1201);
    expect(
      brandStoryInputSchema.safeParse({
        headline: "QUIET FORM",
        story: tooLong,
        process: "Pattern studies and seam tests.",
        materialsAndMakers: "Local textile artisans in Java.",
      }).success
    ).toBe(false);
  });

  it("allows a fully empty brand story so storefront hides the section", () => {
    expect(
      brandStoryInputSchema.safeParse({
        headline: "",
        story: "",
        process: "",
        materialsAndMakers: "",
      }).success
    ).toBe(true);
  });

  it("rejects partially filled brand story content", () => {
    expect(
      brandStoryInputSchema.safeParse({
        headline: "QUIET FORM",
        story: "",
        process: "",
        materialsAndMakers: "",
      }).success
    ).toBe(false);
  });

  it("validates story steps including duplicate indexes and unregistered images", () => {
    expect(
      saveStoryStepsInputSchema.safeParse({ scope: "home", steps: [validStoryStep] }).success
    ).toBe(true);
    expect(
      saveStoryStepsInputSchema.safeParse({
        scope: "home",
        steps: [validStoryStep, { ...validStoryStep, numberStr: "02" }],
      }).success
    ).toBe(false);
    expect(
      saveStoryStepsInputSchema.safeParse({
        scope: "tactix",
        steps: [{ ...validStoryStep, image: "/images/unknown.jpeg" }],
      }).success
    ).toBe(false);
    expect(
      saveStoryStepsInputSchema.safeParse({
        scope: "home",
        steps: [{ ...validStoryStep, imageAlt: "" }],
      }).success
    ).toBe(false);
  });

  it("rejects unknown story scopes", () => {
    expect(saveStoryStepsInputSchema.safeParse({ scope: "unknown", steps: [] }).success).toBe(
      false
    );
  });
});
