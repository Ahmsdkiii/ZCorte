import type { FC } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Factory, Layers, MapPin } from "lucide-react";
import type { BrandStoryDataDTO } from "@/models/types/brand-story";

interface AboutStoryViewProps {
  data: BrandStoryDataDTO;
}

export const AboutStoryView: FC<AboutStoryViewProps> = ({ data }) => {
  return (
    <main id="main" className="w-full flex-1 bg-surface text-ink">
      {/* 1. HERO SECTION */}
      <section
        aria-labelledby="about-hero-heading"
        className="relative border-b border-line px-gutter pt-32 pb-20 md:pt-40 md:pb-28"
      >
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow inline-block border-l-3 border-l-ink pl-2 text-ink">
              EKRAF / LOCAL CRAFT MANIFESTO
            </span>
            <span className="inline-flex items-center gap-1 border border-status-success/30 bg-emerald-50 px-2.5 py-0.5 text-[9px] font-bold tracking-wider uppercase text-status-success">
              <CheckCircle2 size={11} />
              <span>Verified Indonesian Craft</span>
            </span>
          </div>

          <h1
            id="about-hero-heading"
            className="mt-6 font-display text-[clamp(42px,8vw,96px)] font-bold tracking-[-0.04em] text-ink uppercase"
          >
            {data.headline}
          </h1>

          <p className="mt-8 max-w-3xl text-base leading-relaxed text-muted sm:text-lg">
            {data.story}
          </p>
        </div>
      </section>

      {/* 2. THREE CORE CRAFT PILLARS */}
      <section
        aria-labelledby="craft-pillars-heading"
        className="border-b border-line bg-surface-raised px-gutter py-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-12">
            <p className="eyebrow text-muted">FOUNDATIONAL PHILOSOPHY</p>
            <h2
              id="craft-pillars-heading"
              className="mt-2 text-2xl font-bold tracking-tight uppercase sm:text-3xl"
            >
              Architectural Pillars
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {data.craftPillars.map((pillar) => (
              <div key={pillar.num} className="border border-line bg-surface p-6 sm:p-8">
                <span className="eyebrow text-muted">{pillar.num} / PILLAR</span>
                <h3 className="mt-4 font-display text-lg font-bold tracking-tight uppercase text-ink">
                  {pillar.title}
                </h3>
                <p className="mt-3 text-xs leading-relaxed text-muted">{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. SECTION: THE PRODUCTION PROCESS */}
      <section
        aria-labelledby="process-heading"
        className="border-b border-line px-gutter py-20 md:py-28"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-ink" />
              <p className="eyebrow text-muted">SECTION 02 / SMALL-BATCH PROCESS</p>
            </div>
            <h2
              id="process-heading"
              className="font-display text-3xl font-bold tracking-tight uppercase sm:text-4xl"
            >
              Iterative Patterning &amp; Stress Testing
            </h2>
            <p className="text-sm leading-relaxed text-muted">{data.process}</p>
            <div className="space-y-3 border-l-2 border-ink pl-4 pt-2 text-xs text-muted">
              <p>
                <strong className="text-ink">Pattern Prototyping:</strong> Calibrated with ergonomic
                mobility darts for articulated limbs.
              </p>
              <p>
                <strong className="text-ink">Stress-Point Reinforcement:</strong> Heavy-duty
                bar-tacks on load-bearing pocket anchors.
              </p>
              <p>
                <strong className="text-ink">Zero-Excess Production:</strong> Strict batch quotas to
                eradicate post-season deadstock.
              </p>
            </div>
          </div>

          <div className="relative aspect-4/5 w-full overflow-hidden border border-line bg-surface-raised lg:col-span-6">
            <Image
              src="/images/apex/tactix-material.webp"
              alt="Close-up of technical textile structure and seam construction."
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* 4. SECTION: MATERIALS & INDONESIAN MAKERS */}
      <section
        aria-labelledby="makers-heading"
        className="border-b border-line bg-surface-raised px-gutter py-20 md:py-28"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
            <div>
              <div className="flex items-center gap-2">
                <Factory size={16} className="text-ink" />
                <p className="eyebrow text-muted">SECTION 03 / TEXTILE ARTISANS</p>
              </div>
              <h2
                id="makers-heading"
                className="mt-2 text-3xl font-bold tracking-tight uppercase sm:text-4xl"
              >
                Indonesian Maker Collaborative
              </h2>
            </div>
            <p className="max-w-md text-xs text-muted">{data.materialsAndMakers}</p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.artisans.map((artisan) => (
              <div key={artisan.region} className="border border-line bg-surface p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <MapPin size={14} className="text-muted" />
                  <span>{artisan.region}</span>
                </div>
                <div>
                  <h3 className="font-display text-base font-bold uppercase text-ink">
                    {artisan.specialty}
                  </h3>
                  <p className="mt-1 text-[11px] font-mono text-muted">{artisan.material}</p>
                </div>
                <p className="text-xs leading-relaxed text-muted">{artisan.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. CLOSING CTA */}
      <section className="bg-cinematic-bg px-gutter py-20 text-cinematic-text md:py-28">
        <div className="mx-auto max-w-4xl text-center space-y-8">
          <span className="eyebrow text-cinematic-muted">THE CONNECTED SYSTEM</span>
          <h2 className="font-display text-3xl font-bold tracking-tight uppercase sm:text-5xl">
            Experience Quiet Technical Garments.
          </h2>
          <p className="mx-auto max-w-xl text-xs text-cinematic-muted sm:text-sm">
            Discover our three distinct collection expressions engineered for urban readiness and
            open-terrain exploration.
          </p>
          <div className="pt-2">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 border border-white bg-white px-8 py-4 text-xs font-semibold uppercase tracking-widest text-black hover:bg-cinematic-muted"
            >
              <span>Explore The Catalog</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};
