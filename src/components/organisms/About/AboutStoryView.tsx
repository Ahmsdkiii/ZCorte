import type { FC } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/atoms/Icon";
import {
  AboutMakersSection,
  AboutPillarsSection,
  AboutProcessSection,
} from "@/components/organisms/About/AboutCraftSections";
import type { BrandStoryDataDTO } from "@/models/types/brand-story";

interface AboutStoryViewProps {
  data: BrandStoryDataDTO;
}

const ACTION_LINK =
  "group inline-flex min-h-12 items-center justify-between gap-[18px] md:gap-[25px] border-b border-control py-3.5 text-[9px] md:text-[10px] font-semibold tracking-[0.07em] transition-colors";

const STUDIO_METRICS = [
  { label: "ORIGIN", value: "Bandung & Central Java" },
  { label: "PRODUCTION", value: "Small-Batch Atelier" },
  { label: "CHANNEL", value: "Direct-to-Consumer" },
] as const;

export const AboutStoryView: FC<AboutStoryViewProps> = ({ data }) => {
  return (
    <main id="main" className="w-full flex-1 bg-surface text-ink">
      {/* 1. LIGHT EDITORIAL STUDIO SPLIT HERO */}
      <section
        aria-labelledby="about-hero-heading"
        className="border-b border-line bg-surface px-gutter pt-[calc(var(--header-height)+36px)] pb-16 md:pt-[calc(var(--header-height)+56px)] md:pb-24"
      >
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <span className="eyebrow flex items-center text-muted before:mr-2.5 before:inline-block before:h-[7px] before:w-[7px] before:border before:border-control before:bg-ink">
            EKRAF / LOCAL CRAFT MANIFESTO
          </span>
          <span className="border border-line bg-surface-raised px-2.5 py-1 text-[9px] font-semibold tracking-[0.14em] uppercase text-ink">
            VERIFIED INDONESIAN CRAFT
          </span>
        </div>

        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <h1
              id="about-hero-heading"
              className="font-display text-[clamp(36px,5.6vw,78px)] font-bold leading-[0.98] tracking-[-0.045em] uppercase text-ink"
            >
              {data.headline}
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted md:text-base">
              {data.story}
            </p>

            <dl className="mt-10 grid grid-cols-1 gap-4 border-y border-line py-5 sm:grid-cols-3">
              {STUDIO_METRICS.map((item) => (
                <div key={item.label}>
                  <dt className="text-[9px] font-semibold tracking-[0.14em] text-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-xs font-medium text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-wrap items-center gap-8">
              <a className={ACTION_LINK} href="#process">
                <span>PRODUCTION PROCESS</span>
                <Icon
                  name="arrow-up-right"
                  size={16}
                  className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </a>
              <Link className={ACTION_LINK} href="/shop">
                <span>EXPLORE CATALOG</span>
                <Icon
                  name="arrow-up-right"
                  size={16}
                  className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </div>
          </div>

          <figure className="flex flex-col lg:col-span-6">
            <div className="relative aspect-[4/5] w-full overflow-hidden border border-line bg-surface-raised">
              <Image
                src="/images/apex/apextive-transition.jpeg"
                alt="ZCorté technical apparel tested in studio and outdoor transitions."
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 48vw"
                className="object-cover object-center"
              />
            </div>
            <figcaption className="mt-3 text-[8px] tracking-[0.12em] text-muted md:text-[9px]">
              STUDIO DOSSIER 01 — DESIGNED IN BANDUNG, BUILT FOR DAILY TRANSITIONS
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 2. ARCHITECTURAL PILLARS */}
      <AboutPillarsSection pillars={data.craftPillars} />

      {/* 3. SMALL-BATCH PROCESS */}
      <AboutProcessSection process={data.process} />

      {/* 4. INDONESIAN MAKER COLLABORATIVE */}
      <AboutMakersSection materialsAndMakers={data.materialsAndMakers} artisans={data.artisans} />

      {/* 5. ARCHITECTURAL TYPOGRAPHIC CLOSING BAND */}
      <section className="theme-cinematic bg-cinematic-bg px-gutter py-[76px] text-cinematic-text md:py-[110px]">
        <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="eyebrow text-cinematic-muted">THE CONNECTED SYSTEM</span>
            <h2 className="mt-4 text-[clamp(34px,5.2vw,76px)] leading-[0.98] uppercase">
              CRAFTED FOR LONGEVITY.
              <br />
              <span className="text-cinematic-muted">WORN EVERYWHERE.</span>
            </h2>
            <p className="mt-5 max-w-lg text-sm text-[#d2d5d2]">
              Every ZCorté piece is produced in measured batches with local textile partners,
              removing marketplace middlemen to invest directly in material quality.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 lg:col-span-5 lg:items-end">
            <Link className={ACTION_LINK} href="/shop">
              <span>SHOP ALL SYSTEM</span>
              <Icon name="arrow-up-right" size={16} />
            </Link>
            <Link className={ACTION_LINK} href="/collections/tactix">
              <span>EXPLORE TACTIX</span>
              <Icon name="arrow-up-right" size={16} />
            </Link>
            <Link className={ACTION_LINK} href="/collections/apextive">
              <span>EXPLORE APEXTIVE</span>
              <Icon name="arrow-up-right" size={16} />
            </Link>
            <Link className={ACTION_LINK} href="/collections/outdoor">
              <span>EXPLORE OUTDOOR</span>
              <Icon name="arrow-up-right" size={16} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};
