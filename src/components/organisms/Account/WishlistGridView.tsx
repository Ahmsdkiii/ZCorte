"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Heart, ShoppingBag, Trash2 } from "lucide-react";
import { removeWishlistItemAction } from "@/actions/wishlist.actions";
import { useCart } from "@/components/providers/CartProvider";
import { useWishlist } from "@/components/providers/WishlistProvider";
import { getProductStock } from "@/models/domain/productRules";
import type { Product, ProductColorId, ProductSize } from "@/models/types/product";
import type { WishlistItemDTO } from "@/models/types/wishlist";
import { formatIDR } from "@/lib/utils";

interface WishlistGridViewProps {
  initialItems: WishlistItemDTO[];
}

function findFirstAvailableVariant(
  product: Product
): { colorId: ProductColorId; size: ProductSize | null } | null {
  for (const color of product.colors) {
    if (product.sizes.length === 0) {
      if (getProductStock(product, color.id, null) > 0) {
        return { colorId: color.id, size: null };
      }
    } else {
      for (const size of product.sizes) {
        if (getProductStock(product, color.id, size) > 0) {
          return { colorId: color.id, size };
        }
      }
    }
  }
  return null;
}

export function WishlistGridView({ initialItems }: WishlistGridViewProps) {
  const [items, setItems] = useState<WishlistItemDTO[]>(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { addItem, openCart } = useCart();
  const { removeLocalId } = useWishlist();

  const handleRemove = async (productId: string, name: string) => {
    setBusyId(productId);
    setFeedback(null);
    const res = await removeWishlistItemAction(productId);
    setBusyId(null);

    if (res.success) {
      setItems((prev) => prev.filter((item) => item.productId !== productId));
      removeLocalId(productId);
      setFeedback(`Removed ${name} from your wishlist.`);
    } else {
      setFeedback(res.error ?? "Unable to remove item.");
    }
  };

  const handleMoveToBag = async (item: WishlistItemDTO) => {
    if (!item.isAvailable) {
      setFeedback(`${item.product.name} is currently unavailable.`);
      return;
    }
    const available = findFirstAvailableVariant(item.product);
    if (!available) {
      setFeedback(`${item.product.name} is currently out of stock.`);
      return;
    }
    addItem(item.product, available.size, 1, available.colorId);
    openCart();
    setFeedback(
      `Added ${item.product.name}${available.size ? ` (${available.size})` : ""} to your bag.`
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-line pb-6">
        <Link
          href="/account"
          className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-muted uppercase transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Account
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow block text-muted">SAVED ARCHIVE</span>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-ink uppercase">
              MY WISHLIST
            </h1>
          </div>
          <span className="text-xs font-medium tracking-[0.08em] text-muted uppercase">
            {items.length} {items.length === 1 ? "ITEM" : "ITEMS"}
          </span>
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className="mt-6 border border-line bg-surface-raised px-4 py-3 text-xs text-ink"
        >
          {feedback}
        </p>
      )}

      {items.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center border border-line bg-surface-raised px-6 py-16 text-center">
          <Heart className="h-8 w-8 text-muted" aria-hidden="true" />
          <h2 className="mt-4 font-display text-lg font-bold tracking-[0.04em] text-ink uppercase">
            Your Wishlist is Empty
          </h2>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-muted">
            Save technical pieces while exploring ZCorté collections so you can revisit sizing,
            colorways, and availability anytime.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex min-h-11 items-center justify-center bg-button px-6 py-3 text-[11px] font-semibold tracking-[0.14em] text-button-text uppercase transition-colors hover:bg-button-hover"
          >
            EXPLORE COLLECTION
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const { product } = item;
            const primaryColor = product.colors[0];
            const available = findFirstAvailableVariant(product);
            const isBusy = busyId === item.productId;

            return (
              <li
                key={item.id}
                className="flex flex-col border border-line bg-surface transition-colors hover:border-ink/40"
              >
                <Link
                  href={`/shop/${product.slug}`}
                  className="relative aspect-[4/5] w-full overflow-hidden bg-surface-raised"
                >
                  {primaryColor?.images.front && (
                    <Image
                      src={primaryColor.images.front}
                      alt={product.name}
                      fill
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                      className="object-contain p-5 transition-transform duration-300 hover:scale-[1.03]"
                    />
                  )}
                  <span className="absolute top-3 left-3 border-l-2 border-l-ink bg-surface-raised/90 px-2 py-1 text-[9px] font-semibold tracking-[0.14em] text-ink uppercase">
                    {product.collection}
                  </span>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/shop/${product.slug}`}
                        className="text-sm font-bold tracking-[-0.02em] text-ink uppercase hover:text-muted"
                      >
                        {product.name}
                      </Link>
                      <span className="whitespace-nowrap text-xs font-semibold text-ink">
                        {formatIDR(product.price)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      {!item.isAvailable ? "Unavailable" : available ? "In Stock" : "Out of Stock"}
                    </p>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleMoveToBag(item)}
                      disabled={!item.isAvailable || !available || isBusy}
                      className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 bg-button px-3 py-2 text-[10px] font-semibold tracking-[0.12em] text-button-text uppercase transition-colors hover:bg-button-hover disabled:cursor-not-allowed disabled:bg-muted/30 disabled:text-muted"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      {!item.isAvailable
                        ? "UNAVAILABLE"
                        : available
                          ? "MOVE TO BAG"
                          : "OUT OF STOCK"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.productId, product.name)}
                      disabled={isBusy}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="inline-flex min-h-10 w-10 cursor-pointer items-center justify-center border border-line text-muted transition-colors hover:border-red-600 hover:text-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
