"use client";

import React from "react";
import Link from "next/link";

interface StorefrontErrorViewProps {
  eyebrow: string;
  title: string;
  description: string;
  fallbackHref: string;
  fallbackLabel: string;
  onReset: () => void;
}

export function StorefrontErrorView({
  eyebrow,
  title,
  description,
  fallbackHref,
  fallbackLabel,
  onReset,
}: StorefrontErrorViewProps) {
  return (
    <main id="main" className="w-full flex-1 px-gutter py-24 md:py-32">
      <div className="mx-auto max-w-xl border border-line bg-surface-raised p-8 text-center md:p-12">
        <p className="eyebrow text-muted">{eyebrow}</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-ink uppercase md:text-3xl">
          {title}
        </h1>
        <p className="mt-3 text-xs leading-relaxed text-muted">{description}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onReset}
            className="min-h-11 cursor-pointer border border-ink bg-ink px-6 py-3 text-[10px] font-bold tracking-[0.14em] text-surface uppercase transition-colors hover:bg-surface hover:text-ink"
          >
            TRY AGAIN
          </button>
          <Link
            href={fallbackHref}
            className="min-h-11 border border-line bg-surface px-6 py-3 text-[10px] font-bold tracking-[0.14em] text-ink uppercase transition-colors hover:border-ink"
          >
            {fallbackLabel}
          </Link>
        </div>
      </div>
    </main>
  );
}
