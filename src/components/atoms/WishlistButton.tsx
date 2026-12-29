"use client";

import React from "react";
import { Heart } from "lucide-react";
import { useWishlist } from "@/components/providers/WishlistProvider";
import { cn } from "@/lib/utils";

export interface WishlistButtonProps {
  productId: string;
  productName: string;
  variant?: "card" | "pdp";
  className?: string;
}

export function WishlistButton({
  productId,
  productName,
  variant = "card",
  className,
}: WishlistButtonProps) {
  const { isWishlisted, pendingProductIds, toggleWishlist } = useWishlist();
  const saved = isWishlisted(productId);
  const isPending = pendingProductIds.has(productId);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    void toggleWishlist(productId);
  };

  if (variant === "pdp") {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        aria-pressed={saved}
        aria-label={
          saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`
        }
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 border px-4 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50",
          saved
            ? "border-ink bg-ink text-white hover:bg-ink/90"
            : "border-line bg-surface text-ink hover:border-ink hover:bg-surface-raised",
          className
        )}
      >
        <Heart
          className={cn("h-3.5 w-3.5 transition-transform", saved && "fill-current scale-105")}
          aria-hidden="true"
        />
        <span>{saved ? "SAVED" : "SAVE TO WISHLIST"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      className={cn(
        "pointer-events-auto inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-line/80 bg-surface-raised/90 text-ink backdrop-blur-xs transition-colors hover:border-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50",
        saved && "border-ink bg-ink text-white hover:bg-ink/90 hover:text-white",
        className
      )}
    >
      <Heart
        className={cn("h-4 w-4 transition-transform", saved && "fill-current")}
        aria-hidden="true"
      />
    </button>
  );
}
