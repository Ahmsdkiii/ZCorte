"use client";

import { useState, useTransition } from "react";
import type { FC } from "react";
import { useRouter } from "next/navigation";
import {
  saveStoryStepsAction,
  updateBrandStoryAction,
  updateOperationalSettingsAction,
} from "@/actions/admin-settings.actions";
import type { AdminSettingsDataDTO } from "@/models/types/admin-ops";
import type { StoryStepInput, StoryStepScope } from "@/models/types/story";
import { AdminSubpageHeader } from "@/components/organisms/Admin/AdminSubpageHeader";
import { BrandStoryEditorForm } from "@/components/organisms/Admin/Ops/BrandStoryEditorForm";
import {
  OperationalSettingsForm,
  type OperationalSettingsValues,
} from "@/components/organisms/Admin/Ops/OperationalSettingsForm";
import { StoryStepEditor } from "@/components/organisms/Admin/Ops/StoryStepEditor";
import { notify } from "@/lib/notify";

interface AdminSettingsViewProps {
  initialData: AdminSettingsDataDTO;
}

interface FeedbackState {
  message: string | null;
  error: string | null;
}

export const AdminSettingsView: FC<AdminSettingsViewProps> = ({ initialData }) => {
  const router = useRouter();
  const [isSavingOps, startOpsTransition] = useTransition();
  const [isSavingStory, startStoryTransition] = useTransition();
  const [isSavingSteps, startStepsTransition] = useTransition();

  const [storyForm, setStoryForm] = useState({
    headline: initialData.brandStory.headline,
    story: initialData.brandStory.story,
    processText: initialData.brandStory.process,
    makers: initialData.brandStory.materialsAndMakers,
  });

  const [feedback, setFeedback] = useState<FeedbackState>({ message: null, error: null });

  const applyFeedback = (ok: boolean, message: string) => {
    setFeedback(ok ? { message, error: null } : { message: null, error: message });
    if (ok) notify.success("Settings Saved", message);
    else notify.error("Save Failed", message);
  };

  const handleSaveOperational = (values: OperationalSettingsValues) => {
    setFeedback({ message: null, error: null });
    startOpsTransition(async () => {
      const result = await updateOperationalSettingsAction(values);
      applyFeedback(result.ok, result.ok ? "Operational settings saved." : result.message);
      if (result.ok) router.refresh();
    });
  };

  const handleSaveBrandStory = () => {
    setFeedback({ message: null, error: null });
    startStoryTransition(async () => {
      const result = await updateBrandStoryAction({
        headline: storyForm.headline,
        story: storyForm.story,
        process: storyForm.processText,
        materialsAndMakers: storyForm.makers,
      });
      applyFeedback(result.ok, result.ok ? "Brand Story updated." : result.message);
      if (result.ok) router.refresh();
    });
  };

  const handleSaveStorySteps = (scope: StoryStepScope, steps: StoryStepInput[]) => {
    setFeedback({ message: null, error: null });
    startStepsTransition(async () => {
      const result = await saveStoryStepsAction({ scope, steps });
      applyFeedback(
        result.ok,
        result.ok ? `${scope.toUpperCase()} story steps saved.` : result.message
      );
      if (result.ok) router.refresh();
    });
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AdminSubpageHeader
        activeSection="settings"
        eyebrow="FR-027A / STORE CONFIGURATION"
        title="Operational Settings & Brand Story"
        subtitle="Manage shipping rates & ETA, default low-stock thresholds, and live EKRAF narrative for Homepage, /about, and collection stories."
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

        <OperationalSettingsForm
          initialValues={initialData.operational}
          isSaving={isSavingOps}
          onSave={handleSaveOperational}
        />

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
          onSubmit={(event) => {
            event.preventDefault();
            handleSaveBrandStory();
          }}
        />

        <StoryStepEditor
          initialSteps={initialData.storySteps}
          isSaving={isSavingSteps}
          onSave={handleSaveStorySteps}
        />
      </main>
    </div>
  );
};
