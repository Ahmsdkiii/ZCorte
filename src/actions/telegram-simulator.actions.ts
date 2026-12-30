"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { requireRole } from "@/server/auth/guards";
import { telegramNotificationService } from "@/server/services/telegram-notification.service";
import { telegramSimulatorService } from "@/server/services/telegram-simulator.service";
import type { TelegramSimulatorInitialDataDTO } from "@/models/types/telegram";

export interface TelegramActionResult<T = void> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export async function getTelegramSimulatorDataAction(): Promise<
  TelegramActionResult<TelegramSimulatorInitialDataDTO>
> {
  try {
    const owner = await requireRole(Role.OWNER);
    const notifications = await telegramNotificationService.listNotifications(owner.userId);
    return {
      success: true,
      data: {
        ownerName: owner.name || "ZCorté Owner",
        ownerEmail: owner.email,
        notifications,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load Telegram simulator data.";
    return { success: false, error: msg };
  }
}

export async function simulatorRunCommandAction(
  rawCommand: string
): Promise<TelegramActionResult<{ reply: string }>> {
  try {
    const owner = await requireRole(Role.OWNER);
    const trimmed = rawCommand.trim();
    if (!trimmed) {
      return { success: false, error: "Please enter a command (e.g. /summary)." };
    }

    const reply = await telegramSimulatorService.runCommand(trimmed, owner.userId);
    return { success: true, data: { reply } };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to execute simulator command.";
    return { success: false, error: msg };
  }
}

export async function syncTelegramAlertsAction(): Promise<TelegramActionResult> {
  try {
    const owner = await requireRole(Role.OWNER);
    await telegramNotificationService.syncLiveAlerts(owner.userId);
    revalidatePath("/admin/telegram");
    return {
      success: true,
      message: "Live database alerts scanned and synced to inbox (idempotent).",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to sync live alerts.";
    return { success: false, error: msg };
  }
}
