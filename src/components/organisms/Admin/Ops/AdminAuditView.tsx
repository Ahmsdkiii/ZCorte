"use client";

import { useMemo, useState } from "react";
import type { FC } from "react";
import { Lock } from "lucide-react";
import type { AuditChannelFilter, AuditLogEntryDTO } from "@/models/types/admin-ops";
import { AdminSubpageHeader } from "@/components/organisms/Admin/AdminSubpageHeader";

interface AdminAuditViewProps {
  logs: AuditLogEntryDTO[];
}

const CHANNELS: ReadonlyArray<AuditChannelFilter> = ["ALL", "WEB", "SIMULATOR", "TELEGRAM"];

export const AdminAuditView: FC<AdminAuditViewProps> = ({ logs }) => {
  const [channelFilter, setChannelFilter] = useState<AuditChannelFilter>("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (channelFilter !== "ALL" && entry.channel !== channelFilter) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.entity.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.actorEmail.toLowerCase().includes(q)
      );
    });
  }, [channelFilter, logs, query]);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AdminSubpageHeader
        activeSection="audit"
        eyebrow="FR-044 / IMMUTABLE GOVERNANCE LEDGER"
        title="Owner Audit Log"
        subtitle="Read-only trail of owner actions across web dashboard, Telegram simulator, and bot channels."
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {CHANNELS.map((ch) => {
              const active = channelFilter === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`border px-3 py-1.5 text-[10px] font-semibold tracking-wider uppercase transition-colors ${
                    active
                      ? "border-cinematic-bg bg-cinematic-bg text-cinematic-text"
                      : "border-line bg-surface-raised text-muted hover:border-ink hover:text-ink"
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 border border-line bg-surface-raised px-2.5 py-1 text-[9px] font-bold tracking-widest uppercase text-muted">
              <Lock size={11} />
              <span>Read-Only · Immutable</span>
            </span>
            <input
              type="search"
              placeholder="Search action, entity, or actor..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-64 border border-control bg-surface-raised px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-line bg-surface-raised">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface text-[10px] font-semibold tracking-wider uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Timestamp (WIB)</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    No audit log entries recorded for this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-muted">
                      {new Date(entry.createdAt).toLocaleString("id-ID", {
                        timeZone: "Asia/Jakarta",
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block border border-line bg-surface px-2 py-0.5 text-[9px] font-bold tracking-wider uppercase text-ink">
                        {entry.channel}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{entry.actorName}</p>
                      <p className="text-[10px] text-muted">{entry.actorEmail}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-ink">
                      {entry.action}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted">{entry.entity}</td>
                    <td className="max-w-xs truncate px-4 py-3 font-mono text-[10px] text-muted">
                      {entry.metadataPreview}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
};
