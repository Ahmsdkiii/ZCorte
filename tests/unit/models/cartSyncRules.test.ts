import { describe, expect, it } from "vitest";

import { extractGuestCartMergeItems } from "@/models/domain/cartSyncRules";

describe("extractGuestCartMergeItems", () => {
  it("extracts and deduplicates valid sized and one-size variant entries", () => {
    const raw = [
      {
        id: "p1-olive-M",
        colorId: "olive",
        size: "M",
        quantity: 2,
        product: {
          colors: [{ id: "olive", variantIdBySize: { M: "var_m" } }],
        },
      },
      {
        id: "p1-olive-M-dup",
        colorId: "olive",
        size: "M",
        quantity: 3,
        product: {
          colors: [{ id: "olive", variantIdBySize: { M: "var_m" } }],
        },
      },
      {
        id: "p2-graphite-one",
        colorId: "graphite",
        size: null,
        quantity: 1,
        product: {
          colors: [{ id: "graphite", variantIdOneSize: "var_os" }],
        },
      },
    ];

    expect(extractGuestCartMergeItems(raw)).toEqual([
      { variantId: "var_m", quantity: 5 },
      { variantId: "var_os", quantity: 1 },
    ]);
  });

  it("ignores invalid entries and clamps merged quantity to 10", () => {
    const raw = [
      null,
      { id: "bad", colorId: "olive", size: "S", quantity: 0, product: { colors: [] } },
      {
        id: "over",
        colorId: "olive",
        size: "L",
        quantity: 15,
        product: { colors: [{ id: "olive", variantIdBySize: { L: "var_l" } }] },
      },
    ];

    expect(extractGuestCartMergeItems(raw)).toEqual([{ variantId: "var_l", quantity: 10 }]);
    expect(extractGuestCartMergeItems("not-an-array")).toEqual([]);
  });
});
