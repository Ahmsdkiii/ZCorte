import type { Metadata } from "next";
import { CheckoutView } from "@/components/organisms/CheckoutView";
import { buildPageMetadata } from "@/lib/metadata";
import { generateBreadcrumbSchema } from "@/lib/jsonLd";
import { buildShippingMethods } from "@/models/domain/storeSettingsRules";
import { storeSettingsService } from "@/server/services/store-settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Checkout — ZCorté Order Dispatch",
  description:
    "Complete your ZCorté technical equipment order. Configure dispatch coordinates, courier tier, and payment settlement channel.",
  path: "/checkout",
});

export default async function CheckoutPage() {
  const shippingSettings = await storeSettingsService.getShippingSettings();
  const shippingMethods = buildShippingMethods(shippingSettings);
  const breadcrumbJsonLd = generateBreadcrumbSchema([
    { name: "ZCorté", url: "/" },
    { name: "Shop", url: "/shop" },
    { name: "Checkout", url: "/checkout" },
  ]);

  return (
    <main
      id="main"
      className="w-full flex-1 px-gutter pt-[calc(var(--header-height)+36px)] pb-[70px] md:pt-[calc(var(--header-height)+56px)] md:pb-[120px]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <CheckoutView shippingMethods={shippingMethods} />
    </main>
  );
}
