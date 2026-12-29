"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { Ruler, X } from "lucide-react";
import {
  HEIGHT_MAX_CM,
  HEIGHT_MIN_CM,
  WEIGHT_MAX_KG,
  WEIGHT_MIN_KG,
  recommendSize,
  type FitPreference,
} from "@/models/domain/sizeRules";
import type { ProductSize } from "@/models/types/product";
import { SmartSizeResultPanel } from "@/components/organisms/ProductDetailView/SmartSizeResultPanel";
import { cn } from "@/lib/utils";

interface SmartSizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  productName: string;
  availableSizes: ProductSize[];
  stockBySize?: Partial<Record<ProductSize, number>>;
  oneSize: boolean;
  onApplySize: (size: ProductSize) => void;
}

const FIT_OPTIONS: { value: FitPreference; label: string; hint: string }[] = [
  { value: "slim", label: "Slim", hint: "Closer to body" },
  { value: "regular", label: "Regular", hint: "Standard ZCorté cut" },
  { value: "relaxed", label: "Relaxed", hint: "Roomier drape" },
];

export function SmartSizeModal({
  isOpen,
  onClose,
  productName,
  availableSizes,
  stockBySize,
  oneSize,
  onApplySize,
}: SmartSizeModalProps) {
  const titleId = useId();
  const heightId = useId();
  const weightId = useId();

  const [heightInput, setHeightInput] = useState("172");
  const [weightInput, setWeightInput] = useState("68");
  const [fitPreference, setFitPreference] = useState<FitPreference>("regular");

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const result = useMemo(
    () =>
      recommendSize({
        heightCm: Number(heightInput),
        weightKg: Number(weightInput),
        fitPreference,
        availableSizes,
        stockBySize,
        oneSize,
      }),
    [availableSizes, fitPreference, heightInput, oneSize, stockBySize, weightInput]
  );

  if (!isOpen) return null;

  const handleApply = (size: ProductSize) => {
    onApplySize(size);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg border border-line bg-surface p-6 text-ink shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <span className="eyebrow inline-flex items-center gap-1.5 text-muted">
              <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
              SMART SIZE GUIDE
            </span>
            <h2
              id={titleId}
              className="mt-1 font-display text-lg font-bold tracking-[-0.02em] uppercase"
            >
              FIND YOUR SIZE — {productName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Smart Size Guide"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-line text-muted transition-colors hover:border-ink hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={heightId}
              className="block text-[10px] font-semibold tracking-[0.12em] text-muted uppercase"
            >
              Height ({HEIGHT_MIN_CM}–{HEIGHT_MAX_CM} cm)
            </label>
            <input
              id={heightId}
              type="number"
              inputMode="numeric"
              min={HEIGHT_MIN_CM}
              max={HEIGHT_MAX_CM}
              value={heightInput}
              onChange={(e) => setHeightInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full border border-line bg-surface-raised px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={weightId}
              className="block text-[10px] font-semibold tracking-[0.12em] text-muted uppercase"
            >
              Weight ({WEIGHT_MIN_KG}–{WEIGHT_MAX_KG} kg)
            </label>
            <input
              id={weightId}
              type="number"
              inputMode="numeric"
              min={WEIGHT_MIN_KG}
              max={WEIGHT_MAX_KG}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full border border-line bg-surface-raised px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5">
          <span className="block text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Fit Preference
          </span>
          <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Fit preference">
            {FIT_OPTIONS.map((opt) => {
              const selected = fitPreference === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFitPreference(opt.value)}
                  aria-pressed={selected}
                  className={cn(
                    "flex cursor-pointer flex-col items-start border p-2.5 text-left transition-colors",
                    selected
                      ? "border-ink bg-ink text-white"
                      : "border-line bg-surface-raised text-ink hover:border-ink/60"
                  )}
                >
                  <span className="text-[11px] font-bold tracking-[0.1em] uppercase">
                    {opt.label}
                  </span>
                  <span
                    className={cn("mt-0.5 text-[10px]", selected ? "text-white/75" : "text-muted")}
                  >
                    {opt.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <SmartSizeResultPanel result={result} onApplySize={handleApply} />
      </div>
    </div>
  );
}
