"use client";

import { useState } from "react";
import type { FC, FormEvent } from "react";
import type { OperationalSettingsDTO } from "@/models/types/admin-ops";

export interface OperationalSettingsValues {
  standardRate: number;
  standardEta: string;
  expressRate: number;
  expressEta: string;
  defaultLowStockThreshold: number;
}

interface OperationalSettingsFormProps {
  initialValues: OperationalSettingsDTO;
  isSaving: boolean;
  onSave: (values: OperationalSettingsValues) => void;
}

const INPUT_CLASS = "w-full border border-control bg-surface px-3 py-2 text-xs";
const LABEL_CLASS = "mb-1 block text-[10px] font-semibold uppercase text-muted";

export const OperationalSettingsForm: FC<OperationalSettingsFormProps> = ({
  initialValues,
  isSaving,
  onSave,
}) => {
  const [form, setForm] = useState({
    standardRate: String(initialValues.standardRate),
    standardEta: initialValues.standardEta,
    expressRate: String(initialValues.expressRate),
    expressEta: initialValues.expressEta,
    lowThreshold: String(initialValues.defaultLowStockThreshold),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave({
      standardRate: Number.parseInt(form.standardRate, 10) || 0,
      standardEta: form.standardEta.trim(),
      expressRate: Number.parseInt(form.expressRate, 10) || 0,
      expressEta: form.expressEta.trim(),
      defaultLowStockThreshold: Number.parseInt(form.lowThreshold, 10) || 0,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 border border-line bg-surface-raised p-6">
      <div>
        <p className="eyebrow text-muted">LOGISTICS &amp; INVENTORY POLICY</p>
        <h2 className="mt-1 font-display text-lg font-bold uppercase text-ink">
          Shipping Rates, ETA &amp; Low-Stock Threshold
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rate-standard" className={LABEL_CLASS}>
            Standard Shipping (IDR)
          </label>
          <input
            id="rate-standard"
            type="number"
            min={0}
            value={form.standardRate}
            onChange={(e) => setForm((prev) => ({ ...prev, standardRate: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="eta-standard" className={LABEL_CLASS}>
            Standard ETA
          </label>
          <input
            id="eta-standard"
            type="text"
            maxLength={80}
            value={form.standardEta}
            onChange={(e) => setForm((prev) => ({ ...prev, standardEta: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="rate-express" className={LABEL_CLASS}>
            Express Shipping (IDR)
          </label>
          <input
            id="rate-express"
            type="number"
            min={0}
            value={form.expressRate}
            onChange={(e) => setForm((prev) => ({ ...prev, expressRate: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="eta-express" className={LABEL_CLASS}>
            Express ETA
          </label>
          <input
            id="eta-express"
            type="text"
            maxLength={80}
            value={form.expressEta}
            onChange={(e) => setForm((prev) => ({ ...prev, expressEta: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="low-threshold" className={LABEL_CLASS}>
            Default Low-Stock Threshold
          </label>
          <input
            id="low-threshold"
            type="number"
            min={0}
            max={500}
            value={form.lowThreshold}
            onChange={(e) => setForm((prev) => ({ ...prev, lowThreshold: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="border border-button bg-button px-5 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-button-text hover:bg-button-hover disabled:opacity-50"
        >
          {isSaving ? "SAVING..." : "SAVE OPERATIONAL SETTINGS"}
        </button>
      </div>
    </form>
  );
};
