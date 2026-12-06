"use client";

import { StorefrontErrorView } from "@/components/organisms/StorefrontErrorView";

export default function ShopError({ reset }: { reset: () => void }) {
  return (
    <StorefrontErrorView
      eyebrow="ZCORTÉ / CATALOG"
      title="UNABLE TO LOAD CATALOG"
      description="We couldn't load the product catalog right now. Please try again in a moment."
      fallbackHref="/"
      fallbackLabel="BACK TO HOME"
      onReset={reset}
    />
  );
}
