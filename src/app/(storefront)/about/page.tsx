import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/metadata";
import { getBrandStoryDataAction } from "@/actions/brand-story.actions";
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
  const result = await getBrandStoryDataAction();
  return <AboutStoryView data={result.data} />;
}
