import type { FC, FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

interface BrandStoryEditorFormProps {
  headline: string;
  setHeadline: (val: string) => void;
  story: string;
  setStory: (val: string) => void;
  processText: string;
  setProcessText: (val: string) => void;
  makers: string;
  setMakers: (val: string) => void;
  isSaving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export const BrandStoryEditorForm: FC<BrandStoryEditorFormProps> = ({
  headline,
  setHeadline,
  story,
  setStory,
  processText,
  setProcessText,
  makers,
  setMakers,
  isSaving,
  onSubmit,
}) => {
  return (
    <form onSubmit={onSubmit} className="space-y-5 border border-line bg-surface-raised p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-muted">FR-036 / LIVE EKRAF CONTENT</p>
          <h2 className="mt-1 font-display text-lg font-bold uppercase text-ink">
            Brand Story &amp; Local Craft Editor
          </h2>
        </div>
        <Link
          href="/about"
          className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-muted hover:text-ink"
        >
          <span>Preview /about</span>
          <ArrowUpRight size={12} />
        </Link>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="story-headline"
            className="mb-1 block text-[10px] font-semibold uppercase text-muted"
          >
            Manifesto Headline ({headline.length}/200)
          </label>
          <input
            id="story-headline"
            maxLength={200}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full border border-control bg-surface px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label
            htmlFor="story-narrative"
            className="mb-1 block text-[10px] font-semibold uppercase text-muted"
          >
            Brand Story ({story.length}/1200)
          </label>
          <textarea
            id="story-narrative"
            rows={3}
            maxLength={1200}
            value={story}
            onChange={(e) => setStory(e.target.value)}
            className="w-full border border-control bg-surface px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label
            htmlFor="story-process"
            className="mb-1 block text-[10px] font-semibold uppercase text-muted"
          >
            Production Process ({processText.length}/1200)
          </label>
          <textarea
            id="story-process"
            rows={3}
            maxLength={1200}
            value={processText}
            onChange={(e) => setProcessText(e.target.value)}
            className="w-full border border-control bg-surface px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label
            htmlFor="story-makers"
            className="mb-1 block text-[10px] font-semibold uppercase text-muted"
          >
            Materials &amp; Local Makers ({makers.length}/1200)
          </label>
          <textarea
            id="story-makers"
            rows={3}
            maxLength={1200}
            value={makers}
            onChange={(e) => setMakers(e.target.value)}
            className="w-full border border-control bg-surface px-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="border border-button bg-button px-5 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-button-text hover:bg-button-hover disabled:opacity-50"
        >
          {isSaving ? "PUBLISHING..." : "PUBLISH BRAND STORY"}
        </button>
      </div>
    </form>
  );
};

