"use client";

import { StorefrontErrorView } from "@/components/organisms/StorefrontErrorView";

export default function StorefrontError({ reset }: { reset: () => void }) {
  return (
    <StorefrontErrorView
      eyebrow="ZCORTÉ / STOREFRONT"
      title="SOMETHING WENT WRONG"
      description="We couldn't load this page right now. Please try again or browse our catalog."
      fallbackHref="/shop"
      fallbackLabel="BROWSE SHOP"
      onReset={reset}
    />
  );
}
