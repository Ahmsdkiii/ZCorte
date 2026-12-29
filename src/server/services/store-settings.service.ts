import "server-only";

import { Role } from "@prisma/client";

import {
  DEFAULT_LOW_STOCK_THRESHOLD,
  parseNonNegativeInt,
  parseShippingSettings,
} from "@/models/domain/storeSettingsRules";
import type { OperationalSettingsDTO } from "@/models/types/admin-ops";
import type { ShippingSettingsDTO } from "@/models/types/store-settings";
import { requireRole } from "@/server/auth/guards";
import { withTransaction, type TransactionClient } from "@/server/db/transaction";
import { parseOrThrow } from "@/server/lib/zod-validation";
import { auditRepository } from "@/server/repositories/audit.repository";
import {
  STORE_SETTING_KEYS,
  storeSettingsRepository,
} from "@/server/repositories/store-settings.repository";
import {
  operationalSettingsInputSchema,
  type OperationalSettingsInput,
} from "@/validators/store-settings.schema";

function parseOperationalInput(rawInput: unknown): OperationalSettingsInput {
  return parseOrThrow(operationalSettingsInputSchema, rawInput, "Invalid store settings.");
}

function toShippingJson(input: OperationalSettingsInput) {
  return {
    standard: input.standardRate,
    standardEta: input.standardEta,
    express: input.expressRate,
    expressEta: input.expressEta,
  };
}

async function readOperationalSettings(): Promise<OperationalSettingsDTO> {
  const rows = await storeSettingsRepository.findByKeys([
    STORE_SETTING_KEYS.shippingRates,
    STORE_SETTING_KEYS.lowStockThreshold,
  ]);
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const shipping = parseShippingSettings(values.get(STORE_SETTING_KEYS.shippingRates));
  const threshold =
    parseNonNegativeInt(values.get(STORE_SETTING_KEYS.lowStockThreshold)) ??
    DEFAULT_LOW_STOCK_THRESHOLD;

  return {
    standardRate: shipping.standard,
    standardEta: shipping.standardEta,
    expressRate: shipping.express,
    expressEta: shipping.expressEta,
    defaultLowStockThreshold: threshold,
  };
}

export const storeSettingsService = {
  async getOperationalSettings(): Promise<OperationalSettingsDTO> {
    await requireRole(Role.OWNER);
    return readOperationalSettings();
  },

  async getShippingSettings(db?: TransactionClient): Promise<ShippingSettingsDTO> {
    const row = await storeSettingsRepository.findByKey(STORE_SETTING_KEYS.shippingRates, db);
    return parseShippingSettings(row?.value);
  },

  async getDefaultLowStockThreshold(): Promise<number> {
    const row = await storeSettingsRepository.findByKey(STORE_SETTING_KEYS.lowStockThreshold);
    return parseNonNegativeInt(row?.value) ?? DEFAULT_LOW_STOCK_THRESHOLD;
  },

  async updateOperationalSettings(rawInput: unknown): Promise<OperationalSettingsDTO> {
    const owner = await requireRole(Role.OWNER);
    const input = parseOperationalInput(rawInput);
    const shipping = toShippingJson(input);

    await withTransaction(async (tx) => {
      await storeSettingsRepository.upsert(
        STORE_SETTING_KEYS.shippingRates,
        shipping,
        owner.userId,
        tx
      );
      await storeSettingsRepository.upsert(
        STORE_SETTING_KEYS.lowStockThreshold,
        input.defaultLowStockThreshold,
        owner.userId,
        tx
      );
      await auditRepository.createWebLog(
        {
          actorUserId: owner.userId,
          action: "UPDATE_OPERATIONAL_SETTINGS",
          entity: "store_settings",
          metadata: {
            standardRate: input.standardRate,
            standardEta: input.standardEta,
            expressRate: input.expressRate,
            expressEta: input.expressEta,
            defaultLowStockThreshold: input.defaultLowStockThreshold,
          },
        },
        tx
      );
    });

    return {
      standardRate: input.standardRate,
      standardEta: input.standardEta,
      expressRate: input.expressRate,
      expressEta: input.expressEta,
      defaultLowStockThreshold: input.defaultLowStockThreshold,
    };
  },
};
