import { describe, expect, it } from "vitest";

import {
  buildShippingMethods,
  DEFAULT_LOW_STOCK_THRESHOLD,
  DEFAULT_SHIPPING_SETTINGS,
  parseShippingSettings,
  shippingCostFor,
} from "@/models/domain/storeSettingsRules";

describe("parseShippingSettings", () => {
  it("parses a complete shipping payload", () => {
    expect(
      parseShippingSettings({
        standard: 15_000,
        standardEta: "3–5 business days",
        express: 45_000,
        expressEta: "1–2 business days",
      })
    ).toEqual({
      standard: 15_000,
      standardEta: "3–5 business days",
      express: 45_000,
      expressEta: "1–2 business days",
    });
  });

  it("falls back per field for missing or invalid values", () => {
    expect(parseShippingSettings(null)).toEqual(DEFAULT_SHIPPING_SETTINGS);
    expect(parseShippingSettings({ standard: -5, expressEta: "  " })).toEqual(
      DEFAULT_SHIPPING_SETTINGS
    );
    expect(DEFAULT_LOW_STOCK_THRESHOLD).toBe(5);
  });
});

describe("shippingCostFor", () => {
  it("returns the configured standard and express rates", () => {
    const settings = {
      standard: 15_000,
      standardEta: "3–5 business days",
      express: 45_000,
      expressEta: "1–2 business days",
    };
    expect(shippingCostFor("standard", settings)).toBe(15_000);
    expect(shippingCostFor("express", settings)).toBe(45_000);
  });

  it("supports a complimentary standard rate", () => {
    expect(shippingCostFor("standard", { ...DEFAULT_SHIPPING_SETTINGS, standard: 0 })).toBe(0);
  });
});

describe("buildShippingMethods", () => {
  it("builds checkout methods with rates and ETA from settings", () => {
    const methods = buildShippingMethods({
      standard: 12_000,
      standardEta: "2–4 days",
      express: 30_000,
      expressEta: "1 day",
    });

    expect(methods).toHaveLength(2);
    expect(methods[0]).toMatchObject({ id: "standard", price: 12_000, eta: "2–4 days" });
    expect(methods[1]).toMatchObject({ id: "express", price: 30_000, eta: "1 day" });
  });
});
