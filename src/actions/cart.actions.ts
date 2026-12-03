"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/server/auth/guards";
import { toActionResult } from "@/server/lib/errors";
import {
  cartService,
  type CartDTO,
  type MergeGuestCartResultDTO,
} from "@/server/services/cart.service";
import {
  addToCartSchema,
  mergeGuestCartSchema,
  removeCartItemSchema,
  updateCartItemSchema,
} from "@/validators/cart";
import { toValidationErrorResult } from "@/validators/product.schema";

async function executeAuthed<TResult>(
  task: () => Promise<ActionResult<TResult>>
): Promise<ActionResult<TResult>> {
  try {
    await requireUser();
    return await task();
  } catch (error) {
    return toActionResult<TResult>(error);
  }
}

async function executeValidated<TInput, TResult>(
  schema: z.ZodType<TInput>,
  rawInput: unknown,
  task: (input: TInput) => Promise<TResult>
): Promise<ActionResult<TResult>> {
  return executeAuthed(async () => {
    const parsed = schema.safeParse(rawInput);
    if (!parsed.success) {
      return toValidationErrorResult<TResult>(parsed.error, "Invalid cart input.");
    }
    return { ok: true, data: await task(parsed.data) };
  });
}

export async function getCartAction(): Promise<ActionResult<CartDTO>> {
  return executeAuthed(async () => ({
    ok: true,
    data: await cartService.getCart(),
  }));
}

export async function addToCart(rawInput: unknown): Promise<ActionResult<CartDTO>> {
  return executeValidated(addToCartSchema, rawInput, (input) => cartService.addItem(input));
}

export async function updateCartItem(rawInput: unknown): Promise<ActionResult<CartDTO>> {
  return executeValidated(updateCartItemSchema, rawInput, (input) => cartService.updateItem(input));
}

export async function removeCartItem(rawInput: unknown): Promise<ActionResult<CartDTO>> {
  return executeValidated(removeCartItemSchema, rawInput, (input) => cartService.removeItem(input));
}

export async function mergeGuestCart(
  rawInput: unknown
): Promise<ActionResult<MergeGuestCartResultDTO>> {
  return executeValidated(mergeGuestCartSchema, rawInput, (input) =>
    cartService.mergeGuestCart(input)
  );
}
