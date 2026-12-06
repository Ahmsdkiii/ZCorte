"use server";

import { Role } from "@prisma/client";
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import type { AuditChannelValue, AuditLogEntryDTO } from "@/models/types/admin-ops";
import type { AdminOpsActionResult } from "@/actions/admin-inventory.actions";

function formatMetadataPreview(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "—";
  const str = JSON.stringify(raw);
  return str.length > 140 ? `${str.slice(0, 140)}…` : str;
}

export async function getAdminAuditLogsAction(): Promise<AdminOpsActionResult<AuditLogEntryDTO[]>> {
  try {
    await requireRole(Role.OWNER);

    const rows = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        actor: { select: { name: true, email: true } },
      },
    });

    return {
      success: true,
      data: rows.map((row) => ({
        id: row.id,
        actorName: row.actor?.name || "System",
        actorEmail: row.actor?.email || "system@zcorte.local",
        channel: row.channel as AuditChannelValue,
        action: row.action,
        entity: row.entity,
        metadataPreview: formatMetadataPreview(row.metadata),
        createdAt: row.createdAt.toISOString(),
      })),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load audit logs.";
    return { success: false, error: msg };
  }
}
