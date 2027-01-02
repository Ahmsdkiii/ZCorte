"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import type { AdminDashboardDataDTO, AdminProductStatus } from "@/models/types/admin";
import type { ReportSalesSummaryDTO } from "@/models/types/report";
import { toActionResult } from "@/server/lib/errors";
import { adminDashboardService } from "@/server/services/admin-dashboard.service";
import { reportService } from "@/server/services/report.service";

export interface AdminActionResult<T = void> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

export async function getAdminDashboardDataAction(): Promise<
  AdminActionResult<AdminDashboardDataDTO>
> {
  try {
    const data = await adminDashboardService.getDashboardData();
    return { success: true, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load admin data";
    return { success: false, error: msg };
  }
}

const reportPeriodSchema = z.enum(["today", "7d", "30d"]);

export async function getAdminReportAction(
  input: unknown
): Promise<ActionResult<ReportSalesSummaryDTO>> {
  const parsed = reportPeriodSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid report period." };
  }

  try {
    return { ok: true, data: await reportService.getSalesSummary(parsed.data) };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adminUpdateProductStatusAction(params: {
  productId: string;
  status: AdminProductStatus;
}): Promise<AdminActionResult> {
  try {
    await adminDashboardService.updateProductStatus(params.productId, params.status);
    revalidatePath("/admin");
    revalidatePath("/shop");
    return { success: true, message: "Product status updated." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update product";
    return { success: false, error: msg };
  }
}
