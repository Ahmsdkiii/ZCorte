import type { FC } from "react";
import Image from "next/image";
import { MapPin } from "lucide-react";
import type { BrandStoryDataDTO } from "@/models/types/brand-story";

const PROCESS_STANDARDS = [
  {
    title: "Pattern Prototyping",
    detail: "Calibrated with ergonomic mobility darts for articulated limbs.",
  },
  {
    title: "Stress-Point Reinforcement",
    detail: "Heavy-duty bar-tacks on load-bearing pocket and strap anchors.",
  },
  {
    title: "Zero-Excess Production",
    detail: "Strict small-batch quotas to eradicate post-season deadstock.",
  },
] as const;

export const AboutPillarsSection: FC<{ pillars: BrandStoryDataDTO["craftPillars"] }> = ({
  pillars,
}) => {
  return (
    <section
      aria-labelledby="craft-pillars-heading"
      className="border-b border-line bg-surface-raised px-gutter py-[76px] md:py-[110px]"
    >
      <div className="mb-8 flex items-center justify-between md:mb-12">
        <span className="eyebrow text-muted">01 / FOUNDATIONAL PHILOSOPHY</span>
        <span className="eyebrow hidden text-muted md:inline">ARCHITECTURAL PILLARS</span>
      </div>
      <h2
        id="craft-pillars-heading"
        className="mb-12 text-[clamp(32px,4.5vw,64px)] uppercase md:mb-16"
      >
        BUILT ON PURPOSE.
        <br />
        <span className="text-muted">NEVER ORNAMENT.</span>
      </h2>

      <div className="grid grid-cols-1 gap-10 border-t border-line pt-10 md:grid-cols-3 md:gap-12 md:pt-12">
        {pillars.map((pillar) => (
          <article key={pillar.num} className="flex flex-col">
            <span className="font-display text-3xl font-bold tracking-[-0.04em] text-muted/60 md:text-4xl">
              {pillar.num}
            </span>
            <h3 className="mt-4 font-display text-xl font-bold tracking-[-0.02em] uppercase text-ink md:text-2xl">
              {pillar.title}
            </h3>
            <p className="mt-3 max-w-[340px] text-[13px] leading-relaxed text-muted">
              {pillar.description}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
};

export const AboutProcessSection: FC<{ process: string }> = ({ process }) => {
  return (
    <section
      id="process"
      aria-labelledby="process-heading"
      className="border-b border-line bg-surface px-gutter py-[76px] md:py-[120px]"
    >
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="space-y-6 lg:col-span-5">
          <p className="eyebrow flex items-center before:mr-2.5 before:inline-block before:h-[7px] before:w-[7px] before:border before:border-control before:bg-ink">
            02 / SMALL-BATCH PROCESS
          </p>
          <h2
            id="process-heading"
            className="text-[clamp(32px,4vw,56px)] font-bold tracking-[-0.04em] uppercase"
          >
            ITERATIVE PATTERNING.
            <br />
            <span className="text-muted">STRESS TESTED.</span>
          </h2>
          <p className="max-w-[440px] text-sm leading-relaxed text-muted">{process}</p>

          <dl className="divide-y divide-line border-y border-line pt-1">
            {PROCESS_STANDARDS.map((item) => (
              <div key={item.title} className="py-3.5">
                <dt className="text-[11px] font-bold tracking-[0.08em] uppercase text-ink">
                  {item.title}
                </dt>
                <dd className="mt-1 text-xs text-muted">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <figure className="flex flex-col lg:col-span-7">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-raised">
            <Image
              src="/images/apex/tactix-material.webp"
              alt="Close-up of technical textile structure and seam construction."
              fill
              sizes="(max-width: 1023px) 100vw, 58vw"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-3 text-[8px] tracking-[0.12em] text-muted md:text-[9px]">
            TECHNICAL STUDY 02 — HIGH-DENSITY WEAVE &amp; BAR-TACK SEAM CALIBRATION
          </figcaption>
        </figure>
      </div>
    </section>
  );
};

export const AboutMakersSection: FC<{
  materialsAndMakers: string;
  artisans: BrandStoryDataDTO["artisans"];
}> = ({ materialsAndMakers, artisans }) => {
  return (
    <section
      id="makers"
      aria-labelledby="makers-heading"
      className="border-b border-line bg-surface-raised px-gutter py-[76px] md:py-[120px]"
    >
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
        <figure className="flex flex-col lg:col-span-6">
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface">
            <Image
              src="/images/apex/apextive-material.jpeg"
              alt="Technical fabric texture developed with local textile mills."
              fill
              sizes="(max-width: 1023px) 100vw, 48vw"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-3 text-[8px] tracking-[0.12em] text-muted md:text-[9px]">
            INDONESIAN TEXTILE COLLABORATIVE — WEST &amp; CENTRAL JAVA WORKSHOPS
          </figcaption>
        </figure>

        <div className="lg:col-span-6">
          <p className="eyebrow text-muted">03 / TEXTILE ARTISANS (EKRAF)</p>
          <h2
            id="makers-heading"
            className="mt-4 text-[clamp(32px,4vw,56px)] font-bold tracking-[-0.04em] uppercase"
          >
            INDONESIAN MAKER
            <br />
            <span className="text-muted">COLLABORATIVE.</span>
          </h2>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted">{materialsAndMakers}</p>

          <div className="mt-10 divide-y divide-line border-y border-line">
            {artisans.map((artisan) => (
              <article key={artisan.region} className="py-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase text-ink">
                    <MapPin size={12} className="text-muted" aria-hidden="true" />
                    <span>{artisan.region}</span>
                  </span>
                  <span className="font-mono text-[10px] text-muted">{artisan.material}</span>
                </div>
                <h3 className="mt-2 font-display text-lg font-bold tracking-[-0.02em] uppercase text-ink">
                  {artisan.specialty}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted">{artisan.description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
