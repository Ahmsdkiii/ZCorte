"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import type { WishlistItemDTO, WishlistToggleResult } from "@/models/types/wishlist";
import { requireUser } from "@/server/auth/guards";
import { AppError } from "@/server/lib/errors";
import {
  listWishlistItems,
  listWishlistProductIds,
  removeWishlistForUser,
  toggleWishlistForUser,
} from "@/server/services/wishlist.service";

const productIdSchema = z.string().trim().min(1, "Invalid product ID").max(64);

export interface WishlistIdsActionResult {
  authenticated: boolean;
  productIds: string[];
}

export interface WishlistActionResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
  requiresAuth?: boolean;
}

export async function getWishlistProductIdsAction(): Promise<WishlistIdsActionResult> {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return { authenticated: false, productIds: [] };
    }
    const productIds = await listWishlistProductIds(userId);
    return { authenticated: true, productIds };
  } catch {
    return { authenticated: false, productIds: [] };
  }
}

export async function getWishlistItemsAction(): Promise<WishlistActionResult<WishlistItemDTO[]>> {
  try {
    const { userId } = await requireUser();
    const items = await listWishlistItems(userId);
    return { success: true, data: items };
  } catch (err) {
    if (err instanceof AppError && err.code === "UNAUTHENTICATED") {
      return { success: false, error: err.message, requiresAuth: true };
    }
    return { success: false, error: "Failed to load wishlist." };
  }
}

export async function toggleWishlistAction(
  rawProductId: string
): Promise<WishlistActionResult<WishlistToggleResult>> {
  try {
    const { userId } = await requireUser();
    const parsed = productIdSchema.safeParse(rawProductId);
    if (!parsed.success) {
      return { success: false, error: "Invalid product identifier." };
    }

    const result = await toggleWishlistForUser(userId, parsed.data);
    revalidatePath("/account/wishlist");
    return { success: true, data: result };
  } catch (err) {
    if (err instanceof AppError && err.code === "UNAUTHENTICATED") {
      return { success: false, error: err.message, requiresAuth: true };
    }
    if (err instanceof AppError) {
      return { success: false, error: err.message };
    }
    return { success: false, error: "Could not update wishlist." };
  }
}

export async function removeWishlistItemAction(
  rawProductId: string
): Promise<WishlistActionResult> {
  try {
    const { userId } = await requireUser();
    const parsed = productIdSchema.safeParse(rawProductId);
    if (!parsed.success) {
      return { success: false, error: "Invalid product identifier." };
    }

    await removeWishlistForUser(userId, parsed.data);
    revalidatePath("/account/wishlist");
    return { success: true };
  } catch (err) {
    if (err instanceof AppError && err.code === "UNAUTHENTICATED") {
      return { success: false, error: err.message, requiresAuth: true };
    }
    return { success: false, error: "Could not remove item from wishlist." };
  }
}
