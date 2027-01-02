"use server";

import type { AuditLogEntryDTO } from "@/models/types/admin-ops";
import type { AdminOpsActionResult } from "@/actions/admin-inventory.actions";
import { auditService } from "@/server/services/audit.service";

export async function getAdminAuditLogsAction(): Promise<AdminOpsActionResult<AuditLogEntryDTO[]>> {
  try {
    const data = await auditService.listRecentLogs(100);
    return { success: true, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load audit logs.";
    return { success: false, error: msg };
  }
}
