import { describe, expect, it } from "vitest";

import {
  calculateTotals,
  formatOrderNumber,
  orderPeriod,
  shippingCostFor,
} from "@/models/domain/orderRules";

describe("calculateTotals", () => {
  it("adds item subtotals and integer shipping cost", () => {
    expect(
      calculateTotals(
        [
          { unitPrice: 125_000, quantity: 2 },
          { unitPrice: 80_000, quantity: 1 },
        ],
        45_000
      )
    ).toEqual({ subtotal: 330_000, shippingCost: 45_000, total: 375_000 });
  });

  it("rejects fractional or negative money and invalid quantities", () => {
    expect(() => calculateTotals([{ unitPrice: 1.5, quantity: 1 }], 0)).toThrow(RangeError);
    expect(() => calculateTotals([{ unitPrice: 100, quantity: 0 }], 0)).toThrow(RangeError);
    expect(() => calculateTotals([], -1)).toThrow(RangeError);
  });
});

describe("orderPeriod", () => {
  it("uses the Asia/Jakarta date across the year boundary", () => {
    expect(orderPeriod(new Date("2026-12-31T16:59:00.000Z"))).toBe("2612");
    expect(orderPeriod(new Date("2026-12-31T17:01:00.000Z"))).toBe("2701");
  });
});

describe("formatOrderNumber", () => {
  it("pads the sequence and allows a configured prefix", () => {
    expect(formatOrderNumber(undefined, "2612", 7)).toBe("ZCT-2612-0007");
    expect(formatOrderNumber("SHOP", "2612", 12_345)).toBe("SHOP-2612-12345");
  });
});

describe("shippingCostFor", () => {
  it("returns the configured standard and express rates", () => {
    expect(shippingCostFor("standard")).toBe(0);
    expect(shippingCostFor("express")).toBe(45_000);
  });
});
