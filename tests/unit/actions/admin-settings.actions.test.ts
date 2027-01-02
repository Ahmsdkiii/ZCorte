import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/server/lib/errors";

const serviceMocks = vi.hoisted(() => ({
  getOperationalSettings: vi.fn(),
  updateOperationalSettings: vi.fn(),
  getAdminBrandStory: vi.fn(),
  updateBrandStory: vi.fn(),
  saveStorySteps: vi.fn(),
}));

const cacheMocks = vi.hoisted(() => ({
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => cacheMocks);
vi.mock("@/server/services/store-settings.service", () => ({
  storeSettingsService: {
    getOperationalSettings: serviceMocks.getOperationalSettings,
    updateOperationalSettings: serviceMocks.updateOperationalSettings,
  },
}));
vi.mock("@/server/services/brand-story.service", () => ({
  brandStoryService: {
    getAdminBrandStory: serviceMocks.getAdminBrandStory,
    updateBrandStory: serviceMocks.updateBrandStory,
    saveStorySteps: serviceMocks.saveStorySteps,
  },
}));

import {
  getAdminSettingsDataAction,
  saveStoryStepsAction,
  updateBrandStoryAction,
  updateOperationalSettingsAction,
} from "@/actions/admin-settings.actions";

const operational = {
  standardRate: 15_000,
  standardEta: "3–5 business days",
  expressRate: 45_000,
  expressEta: "1–2 business days",
  defaultLowStockThreshold: 5,
};

const brandStory = {
  headline: "QUIET FORM, CONSIDERED CRAFT.",
  story: "ZCorté builds durable everyday silhouettes with local makers.",
  process: "Every piece passes pattern studies and seam testing.",
  materialsAndMakers: "Crafted with Indonesian textile artisans in Java.",
};

describe("admin settings actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads operational settings, brand story, and story steps", async () => {
    const storySteps = { home: [], tactix: [], apextive: [], outdoor: [] };
    serviceMocks.getOperationalSettings.mockResolvedValue(operational);
    serviceMocks.getAdminBrandStory.mockResolvedValue({ content: brandStory, storySteps });

    const result = await getAdminSettingsDataAction();

    expect(result).toEqual({ ok: true, data: { operational, brandStory, storySteps } });
  });

  it("invalidates store-settings tag after updating operational settings", async () => {
    serviceMocks.updateOperationalSettings.mockResolvedValue(operational);

    const result = await updateOperationalSettingsAction(operational);

    expect(result).toEqual({ ok: true, data: operational });
    expect(cacheMocks.updateTag).toHaveBeenCalledWith("store-settings");
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith("/checkout");
  });

  it("invalidates brand-story tag and story routes after publishing brand story", async () => {
    serviceMocks.updateBrandStory.mockResolvedValue(brandStory);

    const result = await updateBrandStoryAction(brandStory);

    expect(result).toEqual({ ok: true, data: brandStory });
    expect(cacheMocks.updateTag).toHaveBeenCalledWith("brand-story");
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith("/about");
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith("/collections/tactix");
  });

  it("revalidates only the affected collection scope when saving story steps", async () => {
    serviceMocks.saveStorySteps.mockResolvedValue({ scope: "outdoor", count: 2 });

    const result = await saveStoryStepsAction({ scope: "outdoor", steps: [] });

    expect(result).toEqual({ ok: true, data: { scope: "outdoor", count: 2 } });
    expect(cacheMocks.updateTag).toHaveBeenCalledWith("brand-story");
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith("/collections/outdoor");
    expect(cacheMocks.revalidatePath).not.toHaveBeenCalledWith("/collections/tactix");
  });

  it("maps service authorization and validation errors to ActionResult", async () => {
    serviceMocks.updateOperationalSettings.mockRejectedValue(
      new AppError("FORBIDDEN", "You do not have permission to perform this action.")
    );
    serviceMocks.saveStorySteps.mockRejectedValue(
      new AppError("VALIDATION_ERROR", "Step indexes must be unique within a story.")
    );

    await expect(updateOperationalSettingsAction(operational)).resolves.toMatchObject({
      ok: false,
      code: "FORBIDDEN",
    });
    await expect(saveStoryStepsAction({ scope: "home", steps: [] })).resolves.toMatchObject({
      ok: false,
      code: "VALIDATION_ERROR",
    });
    expect(cacheMocks.updateTag).not.toHaveBeenCalled();
  });
});
