export const REGISTERED_PRODUCT_ASSETS = [
  "/images/products/utility-overshirt-olive-front.webp",
  "/images/products/utility-overshirt-olive-back.webp",
  "/images/products/utility-overshirt-graphite-front.jpeg",
  "/images/products/utility-overshirt-graphite-back.jpeg",
  "/images/products/transit-sling-olive-front.webp",
  "/images/products/transit-sling-olive-back.webp",
  "/images/products/transit-sling-graphite-front.webp",
  "/images/products/transit-sling-graphite-back.webp",
  "/images/products/training-shorts-olive-front.webp",
  "/images/products/training-shorts-olive-back.webp",
  "/images/products/training-shorts-graphite-front.webp",
  "/images/products/training-shorts-graphite-back.webp",
  "/images/products/trail-shell-olive-front.webp",
  "/images/products/trail-shell-olive-back.webp",
  "/images/products/trail-shell-graphite-front.webp",
  "/images/products/trail-shell-graphite-back.webp",
  "/images/products/ridge-pack-olive-front.webp",
  "/images/products/ridge-pack-olive-back.jpeg",
  "/images/products/ridge-pack-graphite-front.webp",
  "/images/products/ridge-pack-graphite-back.webp",
  "/images/products/movement-tee-olive-front.webp",
  "/images/products/movement-tee-olive-back.webp",
  "/images/products/movement-tee-graphite-front.webp",
  "/images/products/movement-tee-graphite-back.webp",
  "/images/apex/apextive-transition.jpeg",
  "/images/apex/apextive-material.jpeg",
  "/images/apex/apextive-context.jpeg",
  "/images/apex/tactix-material.webp",
  "/images/apex/tactix-context.webp",
  "/images/apex/tactix-access.jpeg",
  "/images/apex/campaign-tactix-2.webp",
  "/images/apex/campaign-outdoor-front.jpeg",
  "/images/apex/campaign-tactix-1.jpeg",
  "/images/apex/campaign-tactix-0.jpeg",
  "/images/apex/campaign-outdoor-mist.jpeg",
  "/images/apex/campaign-outdoor-3.jpeg",
  "/images/apex/closing.jpeg",
  "/images/apex/campaign-outdoor-2.jpeg",
  "/images/apex/campaign-tactix-3.webp",
  "/images/apex/outdoor-context.jpeg",
  "/images/apex/campaign-outdoor-1.jpeg",
  "/images/apex/outdoor-detail.jpeg",
  "/images/apex/campaign-outdoor-0.jpeg",
  "/images/apex/campaign-main-3.jpeg",
  "/images/apex/campaign-main-2.jpeg",
  "/images/apex/campaign-main-1.jpeg",
  "/images/apex/campaign-main-0.jpeg",
  "/images/apex/campaign-apextive-3.jpeg",
  "/images/apex/campaign-apextive-2.jpeg",
  "/images/apex/campaign-apextive-1.jpeg",
  "/images/apex/campaign-apextive-0.jpeg",
  "/images/apex/premise.jpeg",
] as const;

const REGISTERED_PRODUCT_ASSET_SET = new Set<string>(REGISTERED_PRODUCT_ASSETS);

export type RegisteredProductAsset = (typeof REGISTERED_PRODUCT_ASSETS)[number];

export function isRegisteredProductAsset(value: string): value is RegisteredProductAsset {
  return REGISTERED_PRODUCT_ASSET_SET.has(value);
}

export function getRegisteredProductAssets(): readonly RegisteredProductAsset[] {
  return REGISTERED_PRODUCT_ASSETS;
}
