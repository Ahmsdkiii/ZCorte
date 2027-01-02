import type { RegisteredProductAsset } from "@/models/data/productAssets";
import type { AdminProductInput } from "@/validators/admin-product.schema";

export interface AdminProductDraft {
  name: string;
  price: number;
  description: string;
  collectionSlug: string;
  categorySlug: string;
  material: string;
  fit: "SLIM" | "REGULAR" | "RELAXED";
  status: "ACTIVE" | "DRAFT";
  featured: boolean;
  colorName: string;
  swatchHex: string;
  colorFamily: "NEUTRAL" | "EARTH" | "COOL" | "WARM" | "BOLD";
  imageUrl: RegisteredProductAsset;
  initialStock: number;
}

const APPAREL_SIZES = ["S", "M", "L", "XL"] as const;

function buildSkuPrefix(name: string, colorName: string): string {
  const cleanName = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 14);
  const cleanColor = colorName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 6);
  const token = cleanName || "ITEM";
  const colorToken = cleanColor || "STD";
  return `ZCT-${token}-${colorToken}`;
}

export function buildAdminProductPayload(draft: AdminProductDraft): AdminProductInput {
  const name = draft.name.trim();
  const colorName = draft.colorName.trim() || "Graphite";
  const stock = Math.max(
    0,
    Math.floor(Number.isFinite(draft.initialStock) ? draft.initialStock : 0)
  );
  const skuPrefix = buildSkuPrefix(name, colorName);
  const isOneSize = draft.categorySlug === "accessories";

  const variants = isOneSize
    ? [
        {
          size: null,
          sku: `${skuPrefix}-OS`,
          stock,
          lowStockThreshold: 5,
        },
      ]
    : APPAREL_SIZES.map((size) => ({
        size,
        sku: `${skuPrefix}-${size}`,
        stock,
        lowStockThreshold: 5,
      }));

  return {
    name,
    price: Math.round(draft.price),
    description: draft.description.trim(),
    collectionSlug: draft.collectionSlug,
    categorySlug: draft.categorySlug,
    material: draft.material.trim(),
    fit: draft.fit,
    styleTags: [draft.collectionSlug, draft.categorySlug],
    specifications: {
      Material: draft.material.trim(),
      Fit: draft.fit,
    },
    status: draft.status,
    featured: draft.featured,
    colors: [
      {
        name: colorName,
        swatchHex: draft.swatchHex,
        family: draft.colorFamily,
        images: [
          {
            url: draft.imageUrl,
            view: "FRONT",
            altText: `${name} — ${colorName} front view`,
            sortOrder: 0,
          },
        ],
        variants,
      },
    ],
  };
}
