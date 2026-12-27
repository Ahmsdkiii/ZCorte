import { z } from "zod";

export const inventoryAdjustmentSchema = z
  .object({
    variantId: z.string().min(1, "Variant is required."),
    expectedStock: z.number().int().min(0, "Expected stock cannot be negative."),
    newStock: z.number().int().min(0, "Stock cannot be negative."),
    lowStockThreshold: z.number().int().min(0).max(500, "Threshold cannot exceed 500."),
    reason: z.string().trim().min(3, "Reason must be at least 3 characters.").max(200),
  })
  .strict();

export type InventoryAdjustmentInput = z.infer<typeof inventoryAdjustmentSchema>;
