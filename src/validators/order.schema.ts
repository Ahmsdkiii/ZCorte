import { z } from "zod";

export const cancelMyOrderInputSchema = z
  .object({
    orderNumber: z.string().trim().min(1, "Order number is required."),
    reason: z.string().trim().max(250, "Reason must be at most 250 characters.").optional(),
  })
  .strict();

export type CancelMyOrderInput = z.infer<typeof cancelMyOrderInputSchema>;
