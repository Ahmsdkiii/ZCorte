import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailView } from "@/components/organisms/ProductDetailView";
import { CompleteTheLookSection } from "@/components/organisms/ProductDetailView/CompleteTheLookSection";
import { outfitService } from "@/server/services/outfit.service";
import { productService } from "@/server/services/product.service";
import { isAppError } from "@/server/lib/errors";
import { getProductColor } from "@/models/domain/productRules";
import { generateProductSchema, generateBreadcrumbSchema } from "@/lib/jsonLd";
import { buildPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

async function getPublishedProductOrNull(slug: string) {
  try {
    return await productService.getProductBySlug(slug);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") {
      return null;
    }
    throw error;
  }
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedProductOrNull(slug);

  if (!product) {
    return {
      title: "Product Not Found",
    };
  }

  const defaultColor = getProductColor(product);
  return buildPageMetadata({
    title: `${product.name} — ZCorté`,
    description: product.description,
    path: `/shop/${product.slug}`,
    image: defaultColor.images.front,
  });
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getPublishedProductOrNull(slug);

  if (!product) {
    notFound();
  }

  const outfitSuggestions = await outfitService.suggestForProduct(product);

  const productJsonLd = generateProductSchema(product);
  const breadcrumbJsonLd = generateBreadcrumbSchema([
    { name: "ZCorté", url: "/" },
    { name: "Shop", url: "/shop" },
    {
      name: product.collection.toUpperCase(),
      url: `/shop?collection=${product.collection}`,
    },
    { name: product.name, url: `/shop/${product.slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <main
        id="main"
        className="w-full flex-1 px-gutter pt-[calc(var(--header-height)+38px)] pb-[55px] md:pt-[calc(var(--header-height)+64px)] md:pb-[110px]"
      >
        <ProductDetailView product={product} />

        <CompleteTheLookSection
          baseCollection={product.collection}
          suggestions={outfitSuggestions}
        />
      </main>
    </>
  );
}
