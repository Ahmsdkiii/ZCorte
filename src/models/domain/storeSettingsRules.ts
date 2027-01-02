import type { ShippingMethodId, ShippingMethodOptions } from "../types/checkout";
import type { ShippingSettingsDTO } from "../types/store-settings";

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettingsDTO = {
  standard: 15_000,
  standardEta: "3–5 business days",
  express: 45_000,
  expressEta: "1–2 business days",
};

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export function parseNonNegativeInt(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function parseEtaText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 80 ? trimmed : null;
}

export function parseShippingSettings(value: unknown): ShippingSettingsDTO {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    standard: parseNonNegativeInt(raw.standard) ?? DEFAULT_SHIPPING_SETTINGS.standard,
    standardEta: parseEtaText(raw.standardEta) ?? DEFAULT_SHIPPING_SETTINGS.standardEta,
    express: parseNonNegativeInt(raw.express) ?? DEFAULT_SHIPPING_SETTINGS.express,
    expressEta: parseEtaText(raw.expressEta) ?? DEFAULT_SHIPPING_SETTINGS.expressEta,
  };
}

export function shippingCostFor(
  shippingId: ShippingMethodId,
  settings: ShippingSettingsDTO
): number {
  return shippingId === "express" ? settings.express : settings.standard;
}

export function buildShippingMethods(settings: ShippingSettingsDTO): ShippingMethodOptions {
  return [
    {
      id: "standard",
      label: "Standard Ground Dispatch",
      eta: settings.standardEta,
      price: settings.standard,
      description: "Tracked regional dispatch for all ZCorté apparel & equipment.",
    },
    {
      id: "express",
      label: "Express Priority Courier",
      eta: settings.expressEta,
      price: settings.express,
      description: "Expedited air & priority urban courier with direct signature handoff.",
    },
  ];
}
