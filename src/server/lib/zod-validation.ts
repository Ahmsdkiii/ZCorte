import "server-only";

import type { z } from "zod";

import { AppError } from "@/server/lib/errors";

function collectFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(error.flatten().fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) fieldErrors[field] = messages;
  }
  return fieldErrors;
}

export function parseOrThrow<TSchema extends z.ZodType>(
  schema: TSchema,
  rawInput: unknown,
  fallbackMessage: string
): z.infer<TSchema> {
  const parsed = schema.safeParse(rawInput);
  if (parsed.success) return parsed.data;

  const fieldErrors = collectFieldErrors(parsed.error);
  throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? fallbackMessage, {
    ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
  });
}
