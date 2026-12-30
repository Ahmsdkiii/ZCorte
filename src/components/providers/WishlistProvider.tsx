"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getWishlistProductIdsAction, toggleWishlistAction } from "@/actions/wishlist.actions";
import { notify } from "@/lib/notify";

interface WishlistContextValue {
  wishlistedIds: ReadonlySet<string>;
  isAuthenticated: boolean;
  isLoading: boolean;
  pendingProductIds: ReadonlySet<string>;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => Promise<void>;
  removeLocalId: (productId: string) => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [wishlistedIds, setWishlistedIds] = useState<Set<string>>(new Set());
  const [pendingProductIds, setPendingProductIds] = useState<Set<string>>(new Set());
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getWishlistProductIdsAction()
      .then((res) => {
        if (!active) return;
        setIsAuthenticated(res.authenticated);
        setWishlistedIds(new Set(res.productIds));
      })
      .catch(() => {
        if (active) notify.error("Wishlist Error", "Could not load your wishlist.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const isWishlisted = useCallback(
    (productId: string) => wishlistedIds.has(productId),
    [wishlistedIds]
  );

  const removeLocalId = useCallback((productId: string) => {
    setWishlistedIds((prev) => {
      if (!prev.has(productId)) return prev;
      const next = new Set(prev);
      next.delete(productId);
      return next;
    });
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!isAuthenticated && !isLoading) {
        notify.info("Sign In Required", "Sign in to save pieces to your ZCorté wishlist.");
        const callbackUrl = encodeURIComponent(pathname || "/shop");
        router.push(`/login?callbackUrl=${callbackUrl}`);
        return;
      }

      if (pendingProductIds.has(productId)) return;

      const wasWishlisted = wishlistedIds.has(productId);
      setPendingProductIds((prev) => new Set(prev).add(productId));
      setWishlistedIds((prev) => {
        const next = new Set(prev);
        if (wasWishlisted) next.delete(productId);
        else next.add(productId);
        return next;
      });

      try {
        const result = await toggleWishlistAction(productId);
        if (result.requiresAuth) {
          setIsAuthenticated(false);
          setWishlistedIds((prev) => {
            const next = new Set(prev);
            next.delete(productId);
            return next;
          });
          const callbackUrl = encodeURIComponent(pathname || "/shop");
          router.push(`/login?callbackUrl=${callbackUrl}`);
          return;
        }

        if (!result.success) {
          setWishlistedIds((prev) => {
            const next = new Set(prev);
            if (wasWishlisted) next.add(productId);
            else next.delete(productId);
            return next;
          });
          notify.error("Wishlist Error", result.error ?? "Could not update wishlist.");
        } else {
          notify.success(
            wasWishlisted ? "Removed from Wishlist" : "Saved to Wishlist",
            wasWishlisted ? "Piece removed from your archive." : "Piece saved to your archive."
          );
        }
      } finally {
        setPendingProductIds((prev) => {
          const next = new Set(prev);
          next.delete(productId);
          return next;
        });
      }
    },
    [isAuthenticated, isLoading, pathname, pendingProductIds, router, wishlistedIds]
  );

  return (
    <WishlistContext.Provider
      value={{
        wishlistedIds,
        isAuthenticated,
        isLoading,
        pendingProductIds,
        isWishlisted,
        toggleWishlist,
        removeLocalId,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return ctx;
}
