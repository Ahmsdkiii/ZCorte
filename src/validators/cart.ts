import { z } from "zod";

const MIN_CART_QUANTITY = 1;
const MAX_CART_QUANTITY = 10;
const MAX_MERGE_CART_ITEMS = 20;
const MAX_ID_LENGTH = 64;

function idFieldSchema(label: string) {
  return z
    .string({ message: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(MAX_ID_LENGTH, `${label} is too long.`);
}

const cartQuantitySchema = z
  .number({ message: "Quantity must be an integer." })
  .int("Quantity must be an integer.")
  .min(MIN_CART_QUANTITY, `Quantity must be at least ${MIN_CART_QUANTITY}.`)
  .max(MAX_CART_QUANTITY, `Quantity must be at most ${MAX_CART_QUANTITY}.`);

export const addToCartSchema = z
  .object({
    variantId: idFieldSchema("Variant ID"),
    quantity: cartQuantitySchema,
  })
  .strict();

export type AddToCartInput = z.infer<typeof addToCartSchema>;

export const updateCartItemSchema = z
  .object({
    itemId: idFieldSchema("Item ID"),
    quantity: cartQuantitySchema,
  })
  .strict();

export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

export const removeCartItemSchema = z
  .object({
    itemId: idFieldSchema("Item ID"),
  })
  .strict();

export type RemoveCartItemInput = z.infer<typeof removeCartItemSchema>;

export const mergeGuestCartSchema = z
  .object({
    items: z
      .array(addToCartSchema)
      .max(MAX_MERGE_CART_ITEMS, `Cannot merge more than ${MAX_MERGE_CART_ITEMS} items.`),
  })
  .strict();

export type MergeGuestCartInput = z.infer<typeof mergeGuestCartSchema>;
