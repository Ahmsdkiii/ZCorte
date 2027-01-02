import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  user: null as { id: string; email: string; name: string | null; role: Role } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/auth", () => ({
  auth: vi.fn(async () => (authState.user ? { user: authState.user } : null)),
}));
vi.mock("@/server/db/prisma", () => ({
  prisma: {},
}));

import { getAdminAuditLogsAction } from "@/actions/admin-audit.actions";
import { getAdminInventoryDataAction } from "@/actions/admin-inventory.actions";
import { getAdminSettingsDataAction } from "@/actions/admin-settings.actions";
import {
  getTelegramSimulatorDataAction,
  simulatorRunCommandAction,
  syncTelegramAlertsAction,
} from "@/actions/telegram-simulator.actions";
import { AppError } from "@/server/lib/errors";
import { adminOrderService } from "@/server/services/admin-order.service";
import { archiveProduct } from "@/server/services/admin-product.service";
import { brandStoryService } from "@/server/services/brand-story.service";
import { inventoryService } from "@/server/services/inventory.service";
import { reportService } from "@/server/services/report.service";
import { storeSettingsService } from "@/server/services/store-settings.service";
import { telegramSimulatorService } from "@/server/services/telegram-simulator.service";

async function expectAppError(promise: Promise<unknown>, code: "UNAUTHENTICATED" | "FORBIDDEN") {
  const caught = await promise.then(
    () => undefined,
    (error: unknown) => error
  );
  expect(caught).toBeInstanceOf(AppError);
  if (caught instanceof AppError) {
    expect(caught.code).toBe(code);
  }
}

describe("authorization matrix for visitor and customer roles", () => {
  beforeEach(() => {
    authState.user = null;
  });

  it.each([
    ["Visitor (unauthenticated)", null, "UNAUTHENTICATED"] as const,
    [
      "Customer (non-owner)",
      { id: "cust_1", email: "customer@test.local", name: "Customer", role: Role.CUSTOMER },
      "FORBIDDEN",
    ] as const,
  ])("rejects %s on all owner services and Telegram commands", async (_label, user, code) => {
    authState.user = user;

    await expectAppError(reportService.getSalesSummary("today"), code);
    await expectAppError(reportService.getDashboard("today", 7), code);
    await expectAppError(reportService.getDailySales(7), code);
    await expectAppError(reportService.getTopProducts(), code);
    await expectAppError(reportService.getLowStock(10), code);
    await expectAppError(reportService.getRecentOrders(), code);
    await expectAppError(adminOrderService.list({}), code);
    await expectAppError(adminOrderService.expireOverdue(), code);
    await expectAppError(archiveProduct("prod_1"), code);
    await expectAppError(inventoryService.getAdminData(), code);
    await expectAppError(inventoryService.listLow(), code);
    await expectAppError(storeSettingsService.getOperationalSettings(), code);
    await expectAppError(brandStoryService.getAdminBrandStory(), code);
    await expectAppError(telegramSimulatorService.runCommand("/sales_today", "cust_1"), code);
    await expectAppError(
      telegramSimulatorService.runCommand("/order ZCT-2611-0001", "cust_1"),
      code
    );
    await expectAppError(telegramSimulatorService.runCommand("/help", "cust_1"), code);
  });

  it("rejects non-OWNER access on Owner Server Actions", async () => {
    authState.user = {
      id: "cust_1",
      email: "customer@test.local",
      name: "Customer",
      role: Role.CUSTOMER,
    };

    await expect(getAdminInventoryDataAction()).resolves.toMatchObject({
      ok: false,
      code: "FORBIDDEN",
    });
    await expect(getAdminSettingsDataAction()).resolves.toMatchObject({
      ok: false,
      code: "FORBIDDEN",
    });
    await expect(getAdminAuditLogsAction()).resolves.toMatchObject({
      success: false,
    });
    await expect(getTelegramSimulatorDataAction()).resolves.toMatchObject({
      success: false,
    });
    await expect(simulatorRunCommandAction("/summary")).resolves.toMatchObject({
      success: false,
    });
    await expect(syncTelegramAlertsAction()).resolves.toMatchObject({
      success: false,
    });
  });
});
