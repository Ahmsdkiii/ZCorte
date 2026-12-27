import { z } from "zod";

import { ID_PHONE_REGEX } from "@/lib/validation";
import { checkoutFormSchema } from "@/validators/checkout.schema";

export const addressInputSchema = checkoutFormSchema
  .pick({
    recipientName: true,
    phone: true,
    street: true,
    apartment: true,
    city: true,
    province: true,
    postalCode: true,
  })
  .extend({ isDefault: z.boolean().optional() })
  .strict();

export const updateAddressInputSchema = addressInputSchema.extend({
  addressId: z.string().trim().min(1).max(64),
});

export const addressIdSchema = z.object({ addressId: z.string().trim().min(1).max(64) }).strict();

export const profileInputSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters long.").max(100),
    phone: z
      .string()
      .trim()
      .regex(ID_PHONE_REGEX, "Enter a valid Indonesian mobile number.")
      .or(z.literal(""))
      .optional(),
    personalizationOptIn: z.boolean().optional(),
  })
  .strict();

export const orderHistoryQuerySchema = z
  .object({
    page: z.number().int().min(1).max(10_000).default(1),
    limit: z.number().int().min(1).max(50).default(10),
  })
  .strict();

export type AddressInput = z.infer<typeof addressInputSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressInputSchema>;
export type ProfileInput = z.infer<typeof profileInputSchema>;
export type OrderHistoryQuery = z.infer<typeof orderHistoryQuerySchema>;
