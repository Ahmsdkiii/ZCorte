"use client";

import type { FC } from "react";
import { getRegisteredProductAssets } from "@/models/data/productAssets";
import type { StoryStepDraft } from "@/components/organisms/Admin/Ops/storyStepDrafts";

const INPUT_CLASS = "w-full border border-control bg-surface px-3 py-2 text-xs";
const LABEL_CLASS = "mb-1 block text-[10px] font-semibold uppercase text-muted";
const ASSETS = getRegisteredProductAssets();

interface StoryStepFieldsProps {
  draft: StoryStepDraft;
  index: number;
  onChange: (index: number, patch: Partial<StoryStepDraft>) => void;
  onRemove: (index: number) => void;
}

export const StoryStepFields: FC<StoryStepFieldsProps> = ({ draft, index, onChange, onRemove }) => (
  <fieldset className="space-y-3 border border-line bg-surface p-4">
    <legend className="px-1 text-[10px] font-semibold tracking-wider uppercase text-muted">
      Step {index + 1} / {draft.numberStr}
    </legend>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div>
        <label htmlFor={`step-number-${index}`} className={LABEL_CLASS}>
          Number (01)
        </label>
        <input
          id={`step-number-${index}`}
          value={draft.numberStr}
          maxLength={2}
          onChange={(e) => onChange(index, { numberStr: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label htmlFor={`step-title-${index}`} className={LABEL_CLASS}>
          Title
        </label>
        <input
          id={`step-title-${index}`}
          value={draft.title}
          maxLength={80}
          onChange={(e) => onChange(index, { title: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label htmlFor={`step-headline-${index}`} className={LABEL_CLASS}>
          Headline
        </label>
        <input
          id={`step-headline-${index}`}
          value={draft.headline}
          maxLength={160}
          onChange={(e) => onChange(index, { headline: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
    </div>
    <div>
      <label htmlFor={`step-description-${index}`} className={LABEL_CLASS}>
        Description ({draft.description.length}/1200)
      </label>
      <textarea
        id={`step-description-${index}`}
        rows={2}
        maxLength={1200}
        value={draft.description}
        onChange={(e) => onChange(index, { description: e.target.value })}
        className={INPUT_CLASS}
      />
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor={`step-image-${index}`} className={LABEL_CLASS}>
          Image Asset
        </label>
        <select
          id={`step-image-${index}`}
          value={draft.image}
          onChange={(e) => onChange(index, { image: e.target.value })}
          className={INPUT_CLASS}
        >
          {ASSETS.map((asset) => (
            <option key={asset} value={asset}>
              {asset}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`step-alt-${index}`} className={LABEL_CLASS}>
          Image Alt Text
        </label>
        <input
          id={`step-alt-${index}`}
          value={draft.imageAlt}
          maxLength={200}
          onChange={(e) => onChange(index, { imageAlt: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
    </div>
    <button
      type="button"
      onClick={() => onRemove(index)}
      className="text-[10px] font-semibold tracking-wider uppercase text-status-error hover:underline"
    >
      Remove step
    </button>
  </fieldset>
);
