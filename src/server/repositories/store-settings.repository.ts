import "server-only";

import { Prisma, type PrismaClient } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";

type StoreSettingsDbClient = PrismaClient | TransactionClient;

export const STORE_SETTING_KEYS = {
  shippingRates: "shipping_rates",
  lowStockThreshold: "default_low_stock_threshold",
  brandStory: "brand_story",
} as const;

export type StoreSettingKey = (typeof STORE_SETTING_KEYS)[keyof typeof STORE_SETTING_KEYS];

export const storeSettingsRepository = {
  findByKeys(keys: readonly StoreSettingKey[], db: StoreSettingsDbClient = prisma) {
    return db.storeSetting.findMany({
      where: { key: { in: [...keys] } },
      select: { key: true, value: true },
    });
  },

  findByKey(key: StoreSettingKey, db: StoreSettingsDbClient = prisma) {
    return db.storeSetting.findUnique({
      where: { key },
      select: { key: true, value: true },
    });
  },

  upsert(
    key: StoreSettingKey,
    value: Prisma.InputJsonValue,
    updatedById: string,
    db: StoreSettingsDbClient = prisma
  ) {
    return db.storeSetting.upsert({
      where: { key },
      update: { value, updatedById },
      create: { key, value, updatedById },
      select: { key: true, value: true },
    });
  },
};
