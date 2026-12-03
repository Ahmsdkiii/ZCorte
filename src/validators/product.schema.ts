import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";

const SLUG_REGEX = /^[a-z0-9-]+$/;
const MAX_PRICE_IDR = 100_000_000;
const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 12;

export const PRODUCT_SORT_VALUES = ["featured", "price-asc", "price-desc", "name-asc"] as const;
export const PRODUCT_SIZE_FILTERS = ["all", "S", "M", "L", "XL"] as const;
export const PRODUCT_PRICE_PRESETS = [
  "all",
  "under-500k",
  "500k-1m",
  "1m-1.5m",
  "above-1.5m",
] as const;

function parseNumericCandidate(val: unknown): unknown {
  if (val === undefined || val === "") return undefined;
  if (typeof val === "number") return val;
  if (typeof val === "string" && /^-?\d+(\.\d+)?$/.test(val.trim())) {
    return Number(val.trim());
  }
  return Number.NaN;
}

function baseIntSchema(min: number, max: number, label: string) {
  return z
    .number({ message: `${label} must be an integer.` })
    .int(`${label} must be an integer.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`);
}

function optionalIntSchema(min: number, max: number, label: string) {
  return z.preprocess(parseNumericCandidate, baseIntSchema(min, max, label).optional());
}

function defaultedIntSchema(min: number, max: number, fallback: number, label: string) {
  return z.preprocess(parseNumericCandidate, baseIntSchema(min, max, label).default(fallback));
}

const slugFilterSchema = (label: string, maxLength = 60) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .min(1, `${label} filter cannot be empty.`)
    .max(maxLength, `${label} filter is too long.`)
    .regex(SLUG_REGEX, `Invalid ${label.toLowerCase()} filter.`);

const searchQueryFieldSchema = z
  .string()
  .trim()
  .min(2, "Search query must be at least 2 characters.")
  .max(60, "Search query must be at most 60 characters.");

const catalogFieldSchemas = {
  collection: slugFilterSchema("Collection").optional(),
  category: slugFilterSchema("Category").optional(),
  size: z.enum(PRODUCT_SIZE_FILTERS).optional(),
  color: slugFilterSchema("Color", 40).optional(),
  price: z.enum(PRODUCT_PRICE_PRESETS).optional(),
  minPrice: optionalIntSchema(0, MAX_PRICE_IDR, "minPrice"),
  maxPrice: optionalIntSchema(0, MAX_PRICE_IDR, "maxPrice"),
  q: searchQueryFieldSchema.optional(),
  sort: z.enum(PRODUCT_SORT_VALUES).default("featured"),
  page: defaultedIntSchema(1, 1000, DEFAULT_PAGE, "page"),
  pageSize: defaultedIntSchema(1, 48, DEFAULT_PAGE_SIZE, "pageSize"),
};

export const productCatalogQuerySchema = z
  .object(catalogFieldSchemas)
  .strict()
  .refine(
    (data) =>
      data.minPrice === undefined || data.maxPrice === undefined || data.minPrice <= data.maxPrice,
    {
      message: "minPrice must be less than or equal to maxPrice.",
      path: ["minPrice"],
    }
  );

export type ProductCatalogQueryInput = z.infer<typeof productCatalogQuerySchema>;

export const productSlugSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "Product slug is required.")
      .max(120, "Product slug is too long.")
      .regex(SLUG_REGEX, "Invalid product slug format."),
  })
  .strict();

export type ProductSlugInput = z.infer<typeof productSlugSchema>;

export const productSearchQuerySchema = z
  .object({
    q: searchQueryFieldSchema,
  })
  .strict();

export type ProductSearchQueryInput = z.infer<typeof productSearchQuerySchema>;

function pickFirstParam(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

function parseFieldOrFallback<T>(schema: z.ZodType<T>, raw: string | undefined, fallback: T): T {
  if (raw === undefined) return fallback;
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : fallback;
}

function parsePriceBounds(rawParams: Record<string, string | string[] | undefined>) {
  const minPrice = parseFieldOrFallback(
    catalogFieldSchemas.minPrice,
    pickFirstParam(rawParams.minPrice),
    undefined
  );
  const maxPrice = parseFieldOrFallback(
    catalogFieldSchemas.maxPrice,
    pickFirstParam(rawParams.maxPrice),
    undefined
  );
  const isValid = minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice;
  return isValid ? { minPrice, maxPrice } : { minPrice: undefined, maxPrice: undefined };
}

export function parseCatalogUrlParams(
  rawParams: Record<string, string | string[] | undefined>
): ProductCatalogQueryInput {
  const { minPrice, maxPrice } = parsePriceBounds(rawParams);
  return {
    collection: parseFieldOrFallback(
      catalogFieldSchemas.collection,
      pickFirstParam(rawParams.collection),
      undefined
    ),
    category: parseFieldOrFallback(
      catalogFieldSchemas.category,
      pickFirstParam(rawParams.category),
      undefined
    ),
    size: parseFieldOrFallback(catalogFieldSchemas.size, pickFirstParam(rawParams.size), undefined),
    color: parseFieldOrFallback(
      catalogFieldSchemas.color,
      pickFirstParam(rawParams.color),
      undefined
    ),
    price: parseFieldOrFallback(
      catalogFieldSchemas.price,
      pickFirstParam(rawParams.price),
      undefined
    ),
    minPrice,
    maxPrice,
    q: parseFieldOrFallback(catalogFieldSchemas.q, pickFirstParam(rawParams.q), undefined),
    sort: parseFieldOrFallback(
      catalogFieldSchemas.sort,
      pickFirstParam(rawParams.sort),
      "featured"
    ),
    page: parseFieldOrFallback(
      catalogFieldSchemas.page,
      pickFirstParam(rawParams.page),
      DEFAULT_PAGE
    ),
    pageSize: parseFieldOrFallback(
      catalogFieldSchemas.pageSize,
      pickFirstParam(rawParams.pageSize),
      DEFAULT_PAGE_SIZE
    ),
  };
}

export function toValidationErrorResult<T = never>(
  error: z.ZodError,
  message = "Invalid input."
): ActionResult<T> {
  const flattened = error.flatten().fieldErrors;
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }
  return {
    ok: false,
    code: "VALIDATION_ERROR",
    message,
    ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
  };
}
