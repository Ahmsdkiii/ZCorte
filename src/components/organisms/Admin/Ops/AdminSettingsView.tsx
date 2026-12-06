"use client";

import { useState, useTransition } from "react";
import type { FC, FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  updateBrandStoryAction,
  updateOperationalSettingsAction,
} from "@/actions/admin-settings.actions";
import type { AdminSettingsDataDTO } from "@/models/types/admin-ops";
import { AdminSubpageHeader } from "@/components/organisms/Admin/AdminSubpageHeader";
import { BrandStoryEditorForm } from "@/components/organisms/Admin/Ops/BrandStoryEditorForm";
import { notify } from "@/lib/notify";

interface AdminSettingsViewProps {
  initialData: AdminSettingsDataDTO;
}

export const AdminSettingsView: FC<AdminSettingsViewProps> = ({ initialData }) => {
  const router = useRouter();
  const [isSavingOps, startOpsTransition] = useTransition();
  const [isSavingStory, startStoryTransition] = useTransition();

  const [standardRate, setStandardRate] = useState(String(initialData.operational.standardRate));
  const [expressRate, setExpressRate] = useState(String(initialData.operational.expressRate));
  const [lowThreshold, setLowThreshold] = useState(
    String(initialData.operational.defaultLowStockThreshold)
  );

  const [headline, setHeadline] = useState(initialData.brandStory.headline);
  const [story, setStory] = useState(initialData.brandStory.story);
  const [processText, setProcessText] = useState(initialData.brandStory.process);
  const [makers, setMakers] = useState(initialData.brandStory.materialsAndMakers);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSaveOperational = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    setError(null);

    startOpsTransition(async () => {
      const result = await updateOperationalSettingsAction({
        standardRate: Number.parseInt(standardRate, 10) || 0,
        expressRate: Number.parseInt(expressRate, 10) || 0,
        defaultLowStockThreshold: Number.parseInt(lowThreshold, 10) || 0,
      });

      if (result.success) {
        const msg = result.message || "Operational settings saved.";
        setMessage(msg);
        notify.success("Settings Saved", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to save settings.";
        setError(msg);
        notify.error("Save Failed", msg);
      }
    });
  };

  const handleSaveBrandStory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    setError(null);

    startStoryTransition(async () => {
      const result = await updateBrandStoryAction({
        headline,
        story,
        process: processText,
        materialsAndMakers: makers,
      });

      if (result.success) {
        const msg = result.message || "Brand Story updated.";
        setMessage(msg);
        notify.success("Brand Story Published", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to save Brand Story.";
        setError(msg);
        notify.error("Publish Failed", msg);
      }
    });
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AdminSubpageHeader
        activeSection="settings"
        eyebrow="FR-027A / STORE CONFIGURATION"
        title="Operational Settings & Brand Story"
        subtitle="Manage shipping rates, default low-stock thresholds, and live EKRAF narrative for Homepage and /about."
      />

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-8">
        {message && (
          <div
            role="status"
            className="border border-status-success/40 bg-emerald-50 px-4 py-3 text-xs text-status-success"
          >
            {message}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="border border-status-error/40 bg-red-50 px-4 py-3 text-xs text-status-error"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleSaveOperational}
          className="space-y-5 border border-line bg-surface-raised p-6"
        >
          <div>
            <p className="eyebrow text-muted">LOGISTICS &amp; INVENTORY POLICY</p>
            <h2 className="mt-1 font-display text-lg font-bold uppercase text-ink">
              Shipping Rates &amp; Low-Stock Threshold
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="rate-standard"
                className="mb-1 block text-[10px] font-semibold uppercase text-muted"
              >
                Standard Shipping (IDR)
              </label>
              <input
                id="rate-standard"
                type="number"
                min={0}
                value={standardRate}
                onChange={(e) => setStandardRate(e.target.value)}
                className="w-full border border-control bg-surface px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="rate-express"
                className="mb-1 block text-[10px] font-semibold uppercase text-muted"
              >
                Express Shipping (IDR)
              </label>
              <input
                id="rate-express"
                type="number"
                min={0}
                value={expressRate}
                onChange={(e) => setExpressRate(e.target.value)}
                className="w-full border border-control bg-surface px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="low-threshold"
                className="mb-1 block text-[10px] font-semibold uppercase text-muted"
              >
                Default Low-Stock Threshold
              </label>
              <input
                id="low-threshold"
                type="number"
                min={0}
                value={lowThreshold}
                onChange={(e) => setLowThreshold(e.target.value)}
                className="w-full border border-control bg-surface px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingOps}
              className="border border-button bg-button px-5 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-button-text hover:bg-button-hover disabled:opacity-50"
            >
              {isSavingOps ? "SAVING..." : "SAVE OPERATIONAL SETTINGS"}
            </button>
          </div>
        </form>

        <BrandStoryEditorForm
          headline={headline}
          setHeadline={setHeadline}
          story={story}
          setStory={setStory}
          processText={processText}
          setProcessText={setProcessText}
          makers={makers}
          setMakers={setMakers}
          isSaving={isSavingStory}
          onSubmit={handleSaveBrandStory}
        />
      </main>
    </div>
  );
};
