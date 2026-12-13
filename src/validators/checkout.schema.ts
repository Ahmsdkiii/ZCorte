import { z } from "zod";

const PHONE_REGEX = /^(\+62|62|0)8[0-9]{8,12}$/;
const POSTAL_CODE_REGEX = /^\d{5}$/;

const requiredTextSchema = (label: string) =>
  z
    .string({ message: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`);

export const checkoutFormSchema = z
  .object({
    recipientName: requiredTextSchema("Recipient name").max(
      60,
      "Recipient name must be at most 60 characters."
    ),
    email: z
      .string({ message: "Email is required." })
      .trim()
      .max(254, "Email must be at most 254 characters.")
      .email("Enter a valid email address."),
    phone: z
      .string({ message: "Phone number is required." })
      .trim()
      .regex(PHONE_REGEX, "Enter a valid Indonesian mobile number."),
    street: z
      .string({ message: "Street address is required." })
      .trim()
      .min(5, "Street address must be at least 5 characters.")
      .max(200, "Street address must be at most 200 characters."),
    apartment: z.string().trim().max(100, "Apartment must be at most 100 characters.").optional(),
    city: requiredTextSchema("City").max(100, "City must be at most 100 characters."),
    province: requiredTextSchema("Province").max(100, "Province must be at most 100 characters."),
    postalCode: z
      .string({ message: "Postal code is required." })
      .trim()
      .regex(POSTAL_CODE_REGEX, "Postal code must be exactly 5 digits."),
    notes: z.string().trim().max(250, "Notes must be at most 250 characters.").optional(),
  })
  .strict();

export const placeOrderInputSchema = z
  .object({
    checkout: checkoutFormSchema,
    shippingId: z.enum(["standard", "express"]),
    paymentMethod: z.enum(["VA", "QRIS", "CARD"]),
    cartItems: z
      .array(
        z
          .object({
            variantId: z.string().trim().min(1).max(64),
            quantity: z.number().int().min(1).max(10),
          })
          .strict()
      )
      .min(1)
      .max(20)
      .optional(),
    idempotencyKey: z
      .string({ message: "Idempotency key is required." })
      .trim()
      .min(16, "Idempotency key must be at least 16 characters.")
      .max(100, "Idempotency key must be at most 100 characters."),
  })
  .strict();

export type CheckoutFormInput = z.infer<typeof checkoutFormSchema>;
export type PlaceOrderInput = z.infer<typeof placeOrderInputSchema>;
