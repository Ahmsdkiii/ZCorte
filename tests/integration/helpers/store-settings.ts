import type { Prisma } from "@prisma/client";

import { prisma } from "@/server/db/prisma";

export const TEST_SETTING_KEYS = [
  "shipping_rates",
  "default_low_stock_threshold",
  "brand_story",
] as const;

type TestSettingKey = (typeof TEST_SETTING_KEYS)[number];

interface SettingSnapshotRow {
  key: TestSettingKey;
  value: Prisma.JsonValue;
  updatedById: string | null;
}

export async function snapshotStoreSettings(): Promise<SettingSnapshotRow[]> {
  const rows = await prisma.storeSetting.findMany({
    where: { key: { in: [...TEST_SETTING_KEYS] } },
    select: { key: true, value: true, updatedById: true },
  });
  return rows as SettingSnapshotRow[];
}

export async function restoreStoreSettings(snapshot: SettingSnapshotRow[]): Promise<void> {
  await prisma.storeSetting.deleteMany({ where: { key: { in: [...TEST_SETTING_KEYS] } } });
  for (const row of snapshot) {
    await prisma.storeSetting.create({
      data: {
        key: row.key,
        value: row.value as Prisma.InputJsonValue,
        updatedById: row.updatedById,
      },
    });
  }
}

export async function setShippingRatesForTest(value: Prisma.InputJsonValue): Promise<void> {
  await prisma.storeSetting.upsert({
    where: { key: "shipping_rates" },
    update: { value },
    create: { key: "shipping_rates", value },
  });
}
