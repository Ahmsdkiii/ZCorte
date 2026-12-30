import { describe, expect, it, vi } from "vitest";

const recommend = vi.hoisted(() => vi.fn());

vi.mock("@/server/services/size.service", () => ({
  sizeService: { recommend },
}));

import { recommendSizeAction } from "@/actions/size.actions";

describe("size actions", () => {
  it("rejects measurements outside the supported range", async () => {
    const result = await recommendSizeAction({
      productId: "product-1",
      colorName: "Black",
      heightCm: 120,
      weightKg: 68,
      fitPreference: "regular",
    });

    expect(result).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
    expect(recommend).not.toHaveBeenCalled();
  });
});
