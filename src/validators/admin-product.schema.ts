import { z } from "zod";

import { isRegisteredProductAsset } from "@/server/lib/product-assets";

const PRODUCT_NAME_MIN_LENGTH = 2;
const PRODUCT_NAME_MAX_LENGTH = 100;
const MAX_PRICE_IDR = 100_000_000;
const MAX_DESCRIPTION_LENGTH = 10_000;
const MAX_MATERIAL_LENGTH = 120;
const MAX_TAGS = 20;
const MAX_SPECIFICATIONS = 20;
const MAX_COLORS = 20;
const MAX_IMAGES_PER_COLOR = 12;
const MAX_VARIANTS_PER_COLOR = 20;
const MAX_STOCK = 1_000_000;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const SKU_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

const productIdSchema = z.string().trim().min(1).max(128);

const optionalIdSchema = productIdSchema.optional();

const colorSchema = z
  .object({
    id: optionalIdSchema,
    name: z.string().trim().min(1).max(60),
    swatchHex: z.string().trim().regex(HEX_COLOR_REGEX, "swatchHex must be a 6-digit hex color."),
    family: z.enum(["NEUTRAL", "EARTH", "COOL", "WARM", "BOLD"]),
    images: z
      .array(
        z
          .object({
            id: optionalIdSchema,
            url: z
              .string()
              .trim()
              .refine(isRegisteredProductAsset, "Image asset is not registered."),
            view: z.enum(["FRONT", "BACK", "CONTEXT"]),
            altText: z.string().trim().min(1).max(160),
            sortOrder: z.number().int().min(0).max(999),
          })
          .strict()
      )
      .max(MAX_IMAGES_PER_COLOR),
    variants: z
      .array(
        z
          .object({
            id: optionalIdSchema,
            size: z.enum(["S", "M", "L", "XL"]).nullable(),
            sku: z.string().trim().min(1).max(64).regex(SKU_REGEX, "Invalid SKU format."),
            stock: z.number().int().min(0).max(MAX_STOCK),
            lowStockThreshold: z.number().int().min(0).max(MAX_STOCK),
          })
          .strict()
      )
      .max(MAX_VARIANTS_PER_COLOR),
  })
  .strict();

const productFieldsSchema = {
  id: optionalIdSchema,
  name: z.string().trim().min(PRODUCT_NAME_MIN_LENGTH).max(PRODUCT_NAME_MAX_LENGTH),
  price: z.number().int().min(1000).max(MAX_PRICE_IDR),
  description: z.string().trim().min(1).max(MAX_DESCRIPTION_LENGTH),
  collectionSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  categorySlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  material: z.string().trim().min(1).max(MAX_MATERIAL_LENGTH),
  fit: z.enum(["SLIM", "REGULAR", "RELAXED"]),
  styleTags: z.array(z.string().trim().min(1).max(40)).max(MAX_TAGS),
  specifications: z
    .record(z.string().trim().min(1).max(80), z.string().trim().min(1).max(500))
    .refine(
      (value) => Object.keys(value).length <= MAX_SPECIFICATIONS,
      `At most ${MAX_SPECIFICATIONS} specifications are allowed.`
    ),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
  featured: z.boolean(),
  colors: z.array(colorSchema).max(MAX_COLORS),
};

export const adminProductInputSchema = z
  .object(productFieldsSchema)
  .strict()
  .superRefine((product, context) => {
    const colorNames = new Set<string>();
    const skus = new Set<string>();
    const variantKeys = new Set<string>();
    let imageCount = 0;

    product.colors.forEach((color, colorIndex) => {
      const normalizedColorName = color.name.toLowerCase();
      if (colorNames.has(normalizedColorName)) {
        context.addIssue({
          code: "custom",
          path: ["colors", colorIndex, "name"],
          message: "Color names must be unique.",
        });
      }
      colorNames.add(normalizedColorName);
      imageCount += color.images.length;

      color.variants.forEach((variant, variantIndex) => {
        const normalizedSku = variant.sku.toUpperCase();
        const variantKey = `${color.id ?? colorIndex}:${variant.size ?? "ONE_SIZE"}`;
        if (skus.has(normalizedSku)) {
          context.addIssue({
            code: "custom",
            path: ["colors", colorIndex, "variants", variantIndex, "sku"],
            message: "SKU must be unique.",
          });
        }
        if (variantKeys.has(variantKey)) {
          context.addIssue({
            code: "custom",
            path: ["colors", colorIndex, "variants", variantIndex, "size"],
            message: "Size must be unique per color.",
          });
        }
        skus.add(normalizedSku);
        variantKeys.add(variantKey);
      });
    });

    if (product.status === "ACTIVE" && imageCount === 0) {
      context.addIssue({
        code: "custom",
        path: ["colors"],
        message: "An active product must have at least one image.",
      });
    }

    if (product.status === "ACTIVE" && product.colors.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["colors"],
        message: "An active product must have at least one color.",
      });
    }
  });

export type AdminProductInput = z.infer<typeof adminProductInputSchema>;

export const adminArchiveProductInputSchema = z.object({ id: productIdSchema }).strict();
export type AdminArchiveProductInput = z.infer<typeof adminArchiveProductInputSchema>;
