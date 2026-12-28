"use client";

import { useState, useTransition } from "react";
import { getAdminReportAction } from "@/actions/admin.actions";
import type { ReportChartDays, ReportPeriod } from "@/models/domain/reportRules";
import type { ReportDashboardDTO } from "@/models/types/report";
import { AdminKpiSection } from "@/components/organisms/Admin/AdminKpiSection";
import { AdminSalesChart } from "@/components/organisms/Admin/AdminSalesChart";

interface AdminReportDashboardProps {
  initialReport: ReportDashboardDTO;
}

const REPORT_PERIODS: readonly ReportPeriod[] = ["today", "7d", "30d"];
const PERIOD_LABELS: Record<ReportPeriod, string> = {
  today: "Today",
  "7d": "7 days",
  "30d": "30 days",
};

export function AdminReportDashboard({ initialReport }: AdminReportDashboardProps) {
  const [summary, setSummary] = useState(initialReport.summary);
  const [chartDays, setChartDays] = useState<ReportChartDays>(7);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectPeriod(period: ReportPeriod) {
    setError(null);
    startTransition(async () => {
      const result = await getAdminReportAction(period);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSummary(result.data);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-ink">Sales performance</h2>
          <p className="text-xs text-muted">Calendar-day reporting in Asia/Jakarta.</p>
        </div>
        <div role="group" aria-label="KPI reporting period" className="flex gap-2">
          {REPORT_PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              aria-pressed={summary.period === period}
              disabled={isPending}
              onClick={() => selectPeriod(period)}
              className="min-h-10 border border-line px-3 text-xs font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface disabled:opacity-60"
            >
              {PERIOD_LABELS[period]}
            </button>
          ))}
        </div>
      </div>
      {isPending && <p role="status">Updating report…</p>}
      {error && <p role="alert">{error}</p>}
      <AdminKpiSection summary={summary} />
      <AdminSalesChart
        dailySales={initialReport.dailySales.slice(-chartDays)}
        days={chartDays}
        onChangeDays={setChartDays}
      />
    </div>
  );
}
