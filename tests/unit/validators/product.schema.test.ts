import { describe, expect, it } from "vitest";

import {
  parseCatalogUrlParams,
  productCatalogQuerySchema,
  productSearchQuerySchema,
  productSlugSchema,
  toValidationErrorResult,
} from "@/validators/product.schema";

describe("productCatalogQuerySchema", () => {
  it("applies defaults for empty object and accepts valid filter combinations", () => {
    const emptyParsed = productCatalogQuerySchema.safeParse({});
    expect(emptyParsed.success).toBe(true);
    if (emptyParsed.success) {
      expect(emptyParsed.data.sort).toBe("featured");
      expect(emptyParsed.data.page).toBe(1);
      expect(emptyParsed.data.pageSize).toBe(12);
    }

    const validParsed = productCatalogQuerySchema.safeParse({
      collection: " Tactix ",
      category: "outerwear",
      size: "M",
      color: "Graphite",
      minPrice: "500000",
      maxPrice: 1500000,
      q: "  overshirt  ",
      sort: "price-asc",
      page: 2,
      pageSize: 24,
    });
    expect(validParsed.success).toBe(true);
    if (validParsed.success) {
      expect(validParsed.data.collection).toBe("tactix");
      expect(validParsed.data.color).toBe("graphite");
      expect(validParsed.data.q).toBe("overshirt");
      expect(validParsed.data.minPrice).toBe(500000);
    }
  });

  it("rejects unknown fields, minPrice > maxPrice, invalid sort, and invalid numeric inputs", () => {
    const extraField = productCatalogQuerySchema.safeParse({ extra: "bad" });
    expect(extraField.success).toBe(false);

    const invertedRange = productCatalogQuerySchema.safeParse({
      minPrice: 1500000,
      maxPrice: 500000,
    });
    expect(invertedRange.success).toBe(false);
    if (!invertedRange.success) {
      expect(invertedRange.error.flatten().fieldErrors.minPrice).toBeDefined();
    }

    const invalidFields = productCatalogQuerySchema.safeParse({
      sort: "newest",
      page: 0,
      pageSize: 99,
      minPrice: "abc",
      q: "a",
    });
    expect(invalidFields.success).toBe(false);
    if (!invalidFields.success) {
      const errors = invalidFields.error.flatten().fieldErrors;
      expect(errors.sort).toBeDefined();
      expect(errors.page).toBeDefined();
      expect(errors.pageSize).toBeDefined();
      expect(errors.minPrice).toBeDefined();
      expect(errors.q).toBeDefined();
    }
  });
});

describe("parseCatalogUrlParams", () => {
  it("falls back only invalid fields to default while preserving valid URL filters", () => {
    const parsed = parseCatalogUrlParams({
      collection: "apextive",
      category: "invalid category!",
      size: "XXL",
      sort: "unknown",
      page: "-2",
      pageSize: "200",
      q: "x",
      minPrice: "900000",
      maxPrice: "400000",
      utm_source: "promo",
    });

    expect(parsed).toEqual({
      collection: "apextive",
      category: undefined,
      size: undefined,
      color: undefined,
      price: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      q: undefined,
      sort: "featured",
      page: 1,
      pageSize: 12,
    });
  });
});

describe("productSlugSchema and productSearchQuerySchema", () => {
  it("validates normalized slug and rejects invalid slug characters", () => {
    expect(productSlugSchema.safeParse({ slug: " Utility-Overshirt " }).success).toBe(true);
    expect(productSlugSchema.safeParse({ slug: "bad/slug" }).success).toBe(false);
    expect(productSlugSchema.safeParse({ slug: "ok", extra: true }).success).toBe(false);
  });

  it("enforces 2-60 trimmed characters for search query", () => {
    const ok = productSearchQuerySchema.safeParse({ q: "  movement  " });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.q).toBe("movement");
    }

    expect(productSearchQuerySchema.safeParse({ q: " a " }).success).toBe(false);
    expect(productSearchQuerySchema.safeParse({ q: "x".repeat(61) }).success).toBe(false);
    expect(productSearchQuerySchema.safeParse({ q: "tee", extra: 1 }).success).toBe(false);
  });

  it("maps Zod errors to ActionResult VALIDATION_ERROR with fieldErrors", () => {
    const failed = productSearchQuerySchema.safeParse({ q: "a" });
    expect(failed.success).toBe(false);
    if (!failed.success) {
      const result = toValidationErrorResult(failed.error, "Invalid search query.");
      expect(result).toEqual({
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Invalid search query.",
        fieldErrors: { q: ["Search query must be at least 2 characters."] },
      });
    }
  });
});
