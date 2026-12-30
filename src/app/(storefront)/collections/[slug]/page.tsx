import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollectionView } from "@/components/organisms/CollectionView";
import { mockCollections } from "@/models/data/collections.mock";
import { productService } from "@/server/services/product.service";
import { brandStoryService } from "@/server/services/brand-story.service";
import { buildPageMetadata } from "@/lib/metadata";
import { generateBreadcrumbSchema } from "@/lib/jsonLd";
import type { ProductCollection } from "@/models/types/product";

export const dynamic = "force-dynamic";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

const VALID_SLUGS: ProductCollection[] = ["tactix", "apextive", "outdoor"];

export function generateStaticParams() {
  return VALID_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const collection = mockCollections[slug as keyof typeof mockCollections];

  if (!collection) {
    return buildPageMetadata({
      title: "Collection Not Found",
      description: "The requested ZCorté collection could not be found.",
      path: `/collections/${slug}`,
    });
  }

  return buildPageMetadata({
    title: collection.name,
    description: collection.description,
    path: `/collections/${slug}`,
    image: collection.heroImage,
  });
}

function isProductCollection(slug: string): slug is ProductCollection {
  return (VALID_SLUGS as string[]).includes(slug);
}

export default async function DynamicCollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  if (!isProductCollection(slug)) {
    notFound();
  }

  const collection = mockCollections[slug];
  const [storySteps, { items: products }] = await Promise.all([
    brandStoryService.getStoryStepsByScope(slug),
    productService.queryCatalogProducts({ collection: slug, pageSize: 48 }),
  ]);

  const breadcrumbJsonLd = generateBreadcrumbSchema([
    { name: "ZCorté", url: "/" },
    { name: collection.name, url: `/collections/${slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <CollectionView collection={collection} storySteps={storySteps} products={products} />
    </>
  );
}
