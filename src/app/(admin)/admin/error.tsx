"use client";

import { StorefrontErrorView } from "@/components/organisms/StorefrontErrorView";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <StorefrontErrorView
      eyebrow="ZCORTÉ / COMMAND CENTER"
      title="ADMIN VIEW UNAVAILABLE"
      description="We couldn't load this Owner operational module right now. Retry the request or return to the Command Center overview."
      fallbackHref="/admin"
      fallbackLabel="COMMAND CENTER"
      onReset={reset}
    />
  );
}
