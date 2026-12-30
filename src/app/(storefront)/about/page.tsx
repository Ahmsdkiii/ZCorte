import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/metadata";
import { brandStoryService } from "@/server/services/brand-story.service";
import { AboutStoryView } from "@/components/organisms/About/AboutStoryView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "About Our Craft & Local Makers — ZCorté",
  description:
    "Discover the ZCorté craft manifesto: our design philosophy, small-batch engineering, and collaborative partnerships with Indonesian garment makers.",
  path: "/about",
  image: "/images/apex/premise.jpeg",
});

export default async function AboutPage() {
  const data = await brandStoryService.getStorefrontBrandStory();
  return <AboutStoryView data={data} />;
}
