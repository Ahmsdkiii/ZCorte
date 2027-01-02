import { z } from "zod";
import { ID_PHONE_REGEX } from "@/lib/validation";

export const loginInputSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Valid email is required.")
    .max(254, "Email address is too long.")
    .email("Valid email is required."),
  password: z.string().min(1, "Password is required.").max(128, "Password exceeds maximum length."),
  portal: z.enum(["customer", "admin"]).optional(),
});

export const registerInputSchema = z
  .object({
    name: z.string().trim().min(1, "Full name is required.").max(120, "Full name is too long."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "Valid email is required.")
      .max(254, "Email address is too long.")
      .email("Valid email is required."),
    phone: z
      .string()
      .trim()
      .transform((value) => value.replace(/[\s-]/g, ""))
      .pipe(
        z
          .string()
          .min(1, "Phone number is required.")
          .max(20, "Phone number is too long.")
          .regex(
            ID_PHONE_REGEX,
            "Enter a valid Indonesian mobile number (e.g. +628123456789 or 08123456789)."
          )
      ),
    password: z
      .string()
      .min(10, "Password must be at least 10 characters long.")
      .max(128, "Password exceeds maximum length."),
    confirmPassword: z.string().max(128).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });
