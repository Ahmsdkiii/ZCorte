export type ReportPeriod = "today" | "7d" | "30d";
export type ReportChartDays = 7 | 30;

export interface ReportDateRange {
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
}

export interface DailySalesPoint {
  date: string;
  verifiedSales: number;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS: Record<ReportPeriod, number> = {
  today: 1,
  "7d": 7,
  "30d": 30,
};

function getWibDateKey(date: Date): string {
  if (Number.isNaN(date.getTime())) throw new RangeError("Report date must be valid.");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) throw new RangeError("Could not resolve WIB date.");
  return `${year}-${month}-${day}`;
}

function getDateAtWibMidnight(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) throw new RangeError("Could not resolve WIB date.");
  return new Date(Date.UTC(year, month - 1, day) - WIB_OFFSET_MS);
}

function shiftDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) throw new RangeError("Could not resolve WIB date.");
  const date = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS);
  return date.toISOString().slice(0, 10);
}

export function getReportDateRange(period: ReportPeriod, now: Date): ReportDateRange {
  const periodDays = PERIOD_DAYS[period];
  if (!periodDays) throw new RangeError("Unsupported report period.");

  const todayKey = getWibDateKey(now);
  const startKey = shiftDateKey(todayKey, -(periodDays - 1));
  const previousStartKey = shiftDateKey(startKey, -periodDays);
  return {
    start: getDateAtWibMidnight(startKey),
    end: getDateAtWibMidnight(shiftDateKey(todayKey, 1)),
    previousStart: getDateAtWibMidnight(previousStartKey),
    previousEnd: getDateAtWibMidnight(startKey),
  };
}

export function getDailySalesPoints(
  days: ReportChartDays,
  now: Date,
  salesByDate: ReadonlyMap<string, number>
): DailySalesPoint[] {
  const todayKey = getWibDateKey(now);
  return Array.from({ length: days }, (_, index) => {
    const date = shiftDateKey(todayKey, index - days + 1);
    return { date, verifiedSales: salesByDate.get(date) ?? 0 };
  });
}

export function getPreviousPeriodChangePercent(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}
