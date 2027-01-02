import { OrderStatus } from "@prisma/client";
import { z } from "zod";

export const adminOrderListInputSchema = z
  .object({
    status: z.nativeEnum(OrderStatus).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    query: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((input) => !input.from || !input.to || input.from <= input.to, {
    message: "The start date must be before the end date.",
    path: ["from"],
  });

export const adminOrderStatusInputSchema = z
  .object({
    orderId: z.string().trim().min(1),
    toStatus: z.nativeEnum(OrderStatus),
    reason: z.string().trim().max(250).optional(),
    courier: z.string().trim().max(100).optional(),
    trackingNo: z.string().trim().max(100).optional(),
  })
  .strict();

export type AdminOrderListInput = z.infer<typeof adminOrderListInputSchema>;
export type AdminOrderStatusInput = z.infer<typeof adminOrderStatusInputSchema>;
