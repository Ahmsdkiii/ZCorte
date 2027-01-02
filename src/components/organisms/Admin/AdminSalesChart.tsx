import type { FC } from "react";
import type { DailySalesPoint, ReportChartDays } from "@/models/domain/reportRules";
import { formatIDR } from "@/lib/utils";

const CHART_DAY_OPTIONS: readonly ReportChartDays[] = [7, 30];

interface AdminSalesChartProps {
  dailySales: DailySalesPoint[];
  days: ReportChartDays;
  onChangeDays: (days: ReportChartDays) => void;
}

function formatDay(date: string): string {
  return date.slice(5);
}

export const AdminSalesChart: FC<AdminSalesChartProps> = ({ dailySales, days, onChangeDays }) => {
  const maximum = Math.max(...dailySales.map((point) => point.verifiedSales));
  const hasSales = maximum > 0;

  return (
    <section
      aria-labelledby="daily-sales-heading"
      className="border border-line bg-surface-raised p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-muted">PAID PAYMENTS BY WIB DATE</p>
          <h2 id="daily-sales-heading" className="mt-1 text-lg font-bold text-ink">
            Daily Verified Sales
          </h2>
        </div>
        <div role="group" aria-label="Chart date range" className="flex gap-2">
          {CHART_DAY_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={days === option}
              onClick={() => onChangeDays(option)}
              className="min-h-10 border border-line px-3 text-xs font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface"
            >
              {option} days
            </button>
          ))}
        </div>
      </div>

      {!hasSales ? (
        <p className="border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          No verified sales in the last {days} days.
        </p>
      ) : (
        <ol
          aria-label={`Daily verified sales for the last ${days} days`}
          tabIndex={0}
          className="flex items-end gap-2 overflow-x-auto pb-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {dailySales.map((point) => {
            const height =
              point.verifiedSales === 0 ? 2 : Math.max(8, (point.verifiedSales / maximum) * 100);
            return (
              <li
                key={point.date}
                className="flex min-w-10 flex-1 flex-col items-center gap-2"
                title={`${point.date}: ${formatIDR(point.verifiedSales)}`}
              >
                <span className="text-center text-[9px] tabular-nums text-muted">
                  {formatIDR(point.verifiedSales)}
                </span>
                <div className="flex h-36 w-full items-end border-b border-line">
                  <div
                    aria-hidden="true"
                    className="w-full bg-accent-tactix"
                    style={{ height: `${height}%` }}
                  />
                </div>
                <time dateTime={point.date} className="text-[9px] tabular-nums text-muted">
                  {formatDay(point.date)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
