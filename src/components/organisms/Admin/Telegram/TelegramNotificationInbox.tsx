import type { FC } from "react";
import { AlertTriangle, Bell, CheckCircle2, RefreshCw } from "lucide-react";
import type { TelegramNotificationDTO } from "@/models/types/telegram";
import type { NotificationFilter } from "@/hooks/useTelegramSimulatorViewModel";

interface TelegramNotificationInboxProps {
  notifications: TelegramNotificationDTO[];
  filter: NotificationFilter;
  onFilterChange: (filter: NotificationFilter) => void;
  onSyncAlerts: () => void;
  isSyncing: boolean;
}

const FILTER_TABS: ReadonlyArray<{ value: NotificationFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "ORDER_PAID", label: "Order Paid" },
  { value: "LOW_STOCK", label: "Low Stock" },
  { value: "OUT_OF_STOCK", label: "Out of Stock" },
];

function getTypeStyle(type: TelegramNotificationDTO["type"]): string {
  switch (type) {
    case "ORDER_PAID":
      return "border-status-success/40 bg-emerald-50 text-status-success";
    case "OUT_OF_STOCK":
    case "ORDER_CANCELLED_AFTER_PAID":
      return "border-status-error/40 bg-red-50 text-status-error";
    case "LOW_STOCK":
    case "PAYMENT_NEEDS_ATTENTION":
      return "border-amber-600/40 bg-amber-50 text-amber-800";
    default:
      return "border-line bg-surface text-ink";
  }
}

export const TelegramNotificationInbox: FC<TelegramNotificationInboxProps> = ({
  notifications,
  filter,
  onFilterChange,
  onSyncAlerts,
  isSyncing,
}) => {
  return (
    <section
      aria-labelledby="telegram-inbox-heading"
      className="flex h-[680px] flex-col border border-line bg-surface-raised"
    >
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Bell size={16} className="text-ink" />
          <div>
            <h2
              id="telegram-inbox-heading"
              className="font-display text-sm font-bold tracking-tight uppercase text-ink"
            >
              Automated Owner Inbox
            </h2>
            <p className="text-[11px] text-muted">
              Idempotent NotificationLog ({notifications.length} shown)
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isSyncing}
          onClick={onSyncAlerts}
          className="inline-flex items-center gap-1.5 border border-button bg-button px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase text-button-text hover:bg-button-hover disabled:opacity-50"
        >
          <RefreshCw size={12} className={isSyncing ? "animate-spin" : ""} />
          <span>{isSyncing ? "Scanning..." : "Scan Live Alerts"}</span>
        </button>
      </div>

      {/* FILTER BAR */}
      <div className="flex flex-wrap gap-1.5 border-b border-line bg-surface px-4 py-2.5">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onFilterChange(tab.value)}
              className={`border px-2.5 py-1 text-[9px] font-semibold tracking-wider uppercase transition-colors ${
                active
                  ? "border-cinematic-bg bg-cinematic-bg text-cinematic-text"
                  : "border-line bg-surface-raised text-muted hover:border-ink hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* NOTIFICATION LIST */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {notifications.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center border border-dashed border-line bg-surface/60 p-6 text-center">
            <AlertTriangle size={20} className="text-muted" />
            <p className="mt-2 text-xs font-semibold text-ink">No notifications in this filter</p>
            <p className="mt-1 max-w-xs text-[11px] text-muted">
              Click &ldquo;Scan Live Alerts&rdquo; to inspect active PostgreSQL orders &amp; stock
              thresholds and populate the inbox.
            </p>
          </div>
        ) : (
          notifications.map((item) => (
            <article key={item.id} className="space-y-2 border border-line bg-surface p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-block border px-1.5 py-0.5 text-[8px] font-bold tracking-widest uppercase ${getTypeStyle(
                    item.type
                  )}`}
                >
                  {item.type.replaceAll("_", " ")}
                </span>
                <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase text-status-success">
                  <CheckCircle2 size={10} />
                  <span>{item.status}</span>
                </span>
              </div>

              <div>
                <h3 className="text-xs font-bold text-ink">{item.title}</h3>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{item.body}</p>
              </div>

              <div className="flex items-center justify-between border-t border-line/70 pt-2 text-[9px] text-muted">
                <span className="truncate font-mono">{item.dedupeKey}</span>
                <span className="shrink-0 tabular-nums">
                  {new Date(item.createdAt).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
};
