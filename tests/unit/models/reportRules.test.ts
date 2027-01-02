import { describe, expect, it } from "vitest";

import { getDailySalesPoints, getReportDateRange } from "@/models/domain/reportRules";

describe("reportRules", () => {
  it("uses WIB calendar days on either side of midnight", () => {
    const beforeMidnight = getReportDateRange("today", new Date("2026-03-10T16:59:00.000Z"));
    const afterMidnight = getReportDateRange("today", new Date("2026-03-10T17:01:00.000Z"));

    expect(beforeMidnight.start.toISOString()).toBe("2026-03-09T17:00:00.000Z");
    expect(beforeMidnight.end.toISOString()).toBe("2026-03-10T17:00:00.000Z");
    expect(afterMidnight.start.toISOString()).toBe("2026-03-10T17:00:00.000Z");
    expect(afterMidnight.end.toISOString()).toBe("2026-03-11T17:00:00.000Z");
  });

  it("keeps equal-length comparison periods over month boundaries", () => {
    const range = getReportDateRange("7d", new Date("2026-01-31T17:30:00.000Z"));

    expect(range.start.toISOString()).toBe("2026-01-25T17:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-02-01T17:00:00.000Z");
    expect(range.previousStart.toISOString()).toBe("2026-01-18T17:00:00.000Z");
    expect(range.previousEnd.toISOString()).toBe(range.start.toISOString());
  });

  it("zero-fills exactly seven or thirty calendar days", () => {
    const now = new Date("2026-03-10T16:00:00.000Z");
    const sales = new Map([["2026-03-09", 1250]]);
    const weekly = getDailySalesPoints(7, now, sales);
    const monthly = getDailySalesPoints(30, now, sales);

    expect(weekly).toHaveLength(7);
    expect(weekly.at(-1)).toEqual({ date: "2026-03-10", verifiedSales: 0 });
    expect(weekly.find((point) => point.date === "2026-03-09")?.verifiedSales).toBe(1250);
    expect(weekly.filter((point) => point.verifiedSales === 0)).toHaveLength(6);
    expect(monthly).toHaveLength(30);
    expect(monthly.filter((point) => point.verifiedSales === 0)).toHaveLength(29);
  });
});
