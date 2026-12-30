"use client";

import { useState } from "react";
import type { FC, FormEvent } from "react";
import { getRegisteredProductAssets } from "@/models/data/productAssets";
import {
  STORY_STEP_SCOPES,
  type StoryStepAdminDTO,
  type StoryStepInput,
  type StoryStepScope,
} from "@/models/types/story";
import {
  createEmptyStoryStepDraft,
  normalizeStoryStepDrafts,
  toStoryStepDraft,
  type StoryStepDraft,
} from "@/components/organisms/Admin/Ops/storyStepDrafts";
import { StoryStepFields } from "@/components/organisms/Admin/Ops/StoryStepFields";

interface StoryStepEditorProps {
  initialSteps: Record<StoryStepScope, StoryStepAdminDTO[]>;
  isSaving: boolean;
  onSave: (scope: StoryStepScope, steps: StoryStepInput[]) => void;
}

const ASSETS = getRegisteredProductAssets();

export const StoryStepEditor: FC<StoryStepEditorProps> = ({ initialSteps, isSaving, onSave }) => {
  const [activeScope, setActiveScope] = useState<StoryStepScope>("home");
  const [drafts, setDrafts] = useState<Record<StoryStepScope, StoryStepDraft[]>>(() => ({
    home: initialSteps.home.map(toStoryStepDraft),
    tactix: initialSteps.tactix.map(toStoryStepDraft),
    apextive: initialSteps.apextive.map(toStoryStepDraft),
    outdoor: initialSteps.outdoor.map(toStoryStepDraft),
  }));

  const activeDrafts = drafts[activeScope];

  const updateDraft = (index: number, patch: Partial<StoryStepDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [activeScope]: prev[activeScope].map((item, i) =>
        i === index ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeDraft = (index: number) => {
    setDrafts((prev) => ({
      ...prev,
      [activeScope]: prev[activeScope].filter((_, i) => i !== index),
    }));
  };

  const addDraft = () => {
    setDrafts((prev) => ({
      ...prev,
      [activeScope]: [
        ...prev[activeScope],
        createEmptyStoryStepDraft(prev[activeScope].length, ASSETS[0] ?? ""),
      ],
    }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(activeScope, normalizeStoryStepDrafts(activeDrafts));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 border border-line bg-surface-raised p-6">
      <div>
        <p className="eyebrow text-muted">FR-036 / PINNED CINEMATIC STORY STEPS</p>
        <h2 className="mt-1 font-display text-lg font-bold uppercase text-ink">
          Story Steps per Scope
        </h2>
      </div>

      <div role="tablist" aria-label="Story scope" className="flex flex-wrap gap-2">
        {STORY_STEP_SCOPES.map((scope) => (
          <button
            key={scope}
            type="button"
            role="tab"
            aria-selected={scope === activeScope}
            onClick={() => setActiveScope(scope)}
            className={
              scope === activeScope
                ? "border border-ink bg-ink px-3 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-surface"
                : "border border-control px-3 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-muted hover:text-ink"
            }
          >
            {scope}
          </button>
        ))}
      </div>

      {activeDrafts.length === 0 ? (
        <p className="border border-dashed border-line px-4 py-6 text-center text-xs text-muted">
          No story steps yet for {activeScope}. Add one to show the pinned sequence.
        </p>
      ) : (
        <div className="space-y-4">
          {activeDrafts.map((draft, index) => (
            <StoryStepFields
              key={`${activeScope}-${index}`}
              draft={draft}
              index={index}
              onChange={updateDraft}
              onRemove={removeDraft}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-3">
        <button
          type="button"
          onClick={addDraft}
          className="border border-control px-4 py-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-ink hover:border-ink"
        >
          ADD STEP
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="border border-button bg-button px-5 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-button-text hover:bg-button-hover disabled:opacity-50"
        >
          {isSaving ? "SAVING..." : `SAVE ${activeScope.toUpperCase()} STORY`}
        </button>
      </div>
    </form>
  );
};
