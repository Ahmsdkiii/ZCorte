import { z } from "zod";

const orderNumberSchema = z
  .string({ message: "Order number is required." })
  .trim()
  .min(1, "Order number is required.")
  .max(64, "Order number is too long.");

export const simulatePaymentInputSchema = z
  .object({
    orderNumber: orderNumberSchema,
    outcome: z.enum(["success", "failure"]),
  })
  .strict();

export const retryPaymentInputSchema = z
  .object({
    orderNumber: orderNumberSchema,
    paymentMethod: z.enum(["VA", "QRIS", "CARD"]).optional(),
  })
  .strict();

export const markPaidInputSchema = z
  .object({
    providerRef: z.string().trim().min(1).max(200),
    amount: z.number().int().nonnegative(),
    actorUserId: z.string().trim().min(1).nullable(),
  })
  .strict();

export type SimulatePaymentInput = z.infer<typeof simulatePaymentInputSchema>;
export type RetryPaymentInput = z.infer<typeof retryPaymentInputSchema>;
export type MarkPaidInput = z.infer<typeof markPaidInputSchema>;
