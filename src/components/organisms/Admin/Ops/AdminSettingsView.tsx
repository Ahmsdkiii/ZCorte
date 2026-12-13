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

  const [opsForm, setOpsForm] = useState({
    standardRate: String(initialData.operational.standardRate),
    expressRate: String(initialData.operational.expressRate),
    lowThreshold: String(initialData.operational.defaultLowStockThreshold),
  });

  const [storyForm, setStoryForm] = useState({
    headline: initialData.brandStory.headline,
    story: initialData.brandStory.story,
    processText: initialData.brandStory.process,
    makers: initialData.brandStory.materialsAndMakers,
  });

  const [feedback, setFeedback] = useState<{ message: string | null; error: string | null }>({
    message: null,
    error: null,
  });

  const handleSaveOperational = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback({ message: null, error: null });

    startOpsTransition(async () => {
      const result = await updateOperationalSettingsAction({
        standardRate: Number.parseInt(opsForm.standardRate, 10) || 0,
        expressRate: Number.parseInt(opsForm.expressRate, 10) || 0,
        defaultLowStockThreshold: Number.parseInt(opsForm.lowThreshold, 10) || 0,
      });

      if (result.success) {
        const msg = result.message || "Operational settings saved.";
        setFeedback({ message: msg, error: null });
        notify.success("Settings Saved", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to save settings.";
        setFeedback({ message: null, error: msg });
        notify.error("Save Failed", msg);
      }
    });
  };

  const handleSaveBrandStory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback({ message: null, error: null });

    startStoryTransition(async () => {
      const result = await updateBrandStoryAction({
        headline: storyForm.headline,
        story: storyForm.story,
        process: storyForm.processText,
        materialsAndMakers: storyForm.makers,
      });

      if (result.success) {
        const msg = result.message || "Brand Story updated.";
        setFeedback({ message: msg, error: null });
        notify.success("Brand Story Published", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to save Brand Story.";
        setFeedback({ message: null, error: msg });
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
        {feedback.message && (
          <div
            role="status"
            className="border border-status-success/40 bg-emerald-50 px-4 py-3 text-xs text-status-success"
          >
            {feedback.message}
          </div>
        )}
        {feedback.error && (
          <div
            role="alert"
            className="border border-status-error/40 bg-red-50 px-4 py-3 text-xs text-status-error"
          >
            {feedback.error}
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
                value={opsForm.standardRate}
                onChange={(e) => setOpsForm((prev) => ({ ...prev, standardRate: e.target.value }))}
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
                value={opsForm.expressRate}
                onChange={(e) => setOpsForm((prev) => ({ ...prev, expressRate: e.target.value }))}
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
                value={opsForm.lowThreshold}
                onChange={(e) => setOpsForm((prev) => ({ ...prev, lowThreshold: e.target.value }))}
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
          headline={storyForm.headline}
          setHeadline={(headline) => setStoryForm((prev) => ({ ...prev, headline }))}
          story={storyForm.story}
          setStory={(story) => setStoryForm((prev) => ({ ...prev, story }))}
          processText={storyForm.processText}
          setProcessText={(processText) => setStoryForm((prev) => ({ ...prev, processText }))}
          makers={storyForm.makers}
          setMakers={(makers) => setStoryForm((prev) => ({ ...prev, makers }))}
          isSaving={isSavingStory}
          onSubmit={handleSaveBrandStory}
        />
      </main>
    </div>
  );
};
