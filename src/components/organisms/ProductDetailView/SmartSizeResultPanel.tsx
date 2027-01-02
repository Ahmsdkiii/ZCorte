"use client";

import React from "react";
import { Check } from "lucide-react";
import type { SizeRecommendationResult } from "@/models/domain/sizeRules";
import type { ProductSize } from "@/models/types/product";
import { cn } from "@/lib/utils";

interface SmartSizeResultPanelProps {
  result: SizeRecommendationResult;
  onApplySize: (size: ProductSize) => void;
}

export function SmartSizeResultPanel({ result, onApplySize }: SmartSizeResultPanelProps) {
  const recSize = result.recommendedSize;
  const altSize = result.alternativeSize;

  return (
    <div aria-live="polite" className="mt-6 border border-line bg-surface-raised p-4">
      {result.kind === "out_of_range" && (
        <p className="text-xs font-medium text-red-700" role="alert">
          {result.message}
        </p>
      )}

      {result.kind === "unavailable" && (
        <p className="text-xs font-medium text-amber-800" role="status">
          {result.message}
        </p>
      )}

      {result.kind === "one_size" && (
        <div>
          <p className="text-xs font-semibold tracking-[0.08em] text-ink uppercase">
            ONE SIZE FITS MOST
          </p>
          <p className="mt-1 text-xs text-muted">{result.message}</p>
        </div>
      )}

      {result.kind === "recommended" && recSize && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                RECOMMENDED
              </span>
              <span className="font-display text-2xl font-bold text-ink">SIZE {recSize}</span>
            </div>
            <span
              className={cn(
                "border px-2 py-0.5 text-[9px] font-semibold tracking-[0.1em] uppercase",
                result.isRecommendedInStock
                  ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800"
                  : "border-red-600/30 bg-red-500/10 text-red-700"
              )}
            >
              {result.isRecommendedInStock ? "IN STOCK" : "OUT OF STOCK"}
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-muted">{result.message}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            {result.isRecommendedInStock && (
              <button
                type="button"
                onClick={() => onApplySize(recSize)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 bg-button px-4 py-2 text-[10px] font-semibold tracking-[0.12em] text-button-text uppercase transition-colors hover:bg-button-hover"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                APPLY SIZE {recSize}
              </button>
            )}

            {altSize && result.isAlternativeInStock && (
              <button
                type="button"
                onClick={() => onApplySize(altSize)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 border border-line bg-surface px-4 py-2 text-[10px] font-semibold tracking-[0.12em] text-ink uppercase transition-colors hover:border-ink"
              >
                TRY ALTERNATIVE ({altSize})
              </button>
            )}
          </div>
        </div>
      )}

      <p className="mt-3 border-t border-line pt-2.5 text-[10px] leading-relaxed text-muted">
        {result.disclaimer} Your measurements are not saved.
      </p>
    </div>
  );
}
