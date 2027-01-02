import "server-only";

import { Role } from "@prisma/client";
import type { AuditChannelValue, AuditLogEntryDTO } from "@/models/types/admin-ops";
import { requireRole } from "@/server/auth/guards";
import { auditRepository } from "@/server/repositories/audit.repository";

function formatMetadataPreview(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "—";
  const str = JSON.stringify(raw);
  return str.length > 140 ? `${str.slice(0, 140)}…` : str;
}

export const auditService = {
  async listRecentLogs(limit = 100): Promise<AuditLogEntryDTO[]> {
    await requireRole(Role.OWNER);
    const rows = await auditRepository.listRecent(limit);

    return rows.map((row) => ({
      id: row.id,
      actorName: row.actor?.name || "System",
      actorEmail: row.actor?.email || "system@zcorte.local",
      channel: row.channel as AuditChannelValue,
      action: row.action,
      entity: row.entity,
      metadataPreview: formatMetadataPreview(row.metadata),
      createdAt: row.createdAt.toISOString(),
    }));
  },
};
