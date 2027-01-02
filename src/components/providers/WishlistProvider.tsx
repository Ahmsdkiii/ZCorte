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

interface WishlistState {
  wishlistedIds: Set<string>;
  pendingProductIds: Set<string>;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<WishlistState>(() => ({
    wishlistedIds: new Set<string>(),
    pendingProductIds: new Set<string>(),
    isAuthenticated: false,
    isLoading: true,
  }));

  useEffect(() => {
    let active = true;
    getWishlistProductIdsAction()
      .then((res) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          isAuthenticated: res.authenticated,
          wishlistedIds: new Set(res.productIds),
        }));
      })
      .catch(() => {
        if (active) notify.error("Wishlist Error", "Could not load your wishlist.");
      })
      .finally(() => {
        if (active) setState((prev) => ({ ...prev, isLoading: false }));
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const isWishlisted = (productId: string) => state.wishlistedIds.has(productId);

  const removeLocalId = (productId: string) => {
    setState((prev) => {
      if (!prev.wishlistedIds.has(productId)) return prev;
      const next = new Set(prev.wishlistedIds);
      next.delete(productId);
      return { ...prev, wishlistedIds: next };
    });
  };

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!state.isAuthenticated && !state.isLoading) {
        notify.info("Sign In Required", "Sign in to save pieces to your ZCorté wishlist.");
        router.push(`/login?callbackUrl=${encodeURIComponent(pathname || "/shop")}`);
        return;
      }

      if (state.pendingProductIds.has(productId)) return;

      const wasWishlisted = state.wishlistedIds.has(productId);
      setState((prev) => {
        const pending = new Set(prev.pendingProductIds).add(productId);
        const ids = new Set(prev.wishlistedIds);
        if (wasWishlisted) ids.delete(productId);
        else ids.add(productId);
        return { ...prev, pendingProductIds: pending, wishlistedIds: ids };
      });

      try {
        const result = await toggleWishlistAction(productId);
        if (result.requiresAuth) {
          setState((prev) => {
            const ids = new Set(prev.wishlistedIds);
            ids.delete(productId);
            return { ...prev, isAuthenticated: false, wishlistedIds: ids };
          });
          router.push(`/login?callbackUrl=${encodeURIComponent(pathname || "/shop")}`);
          return;
        }

        if (!result.success) {
          setState((prev) => {
            const ids = new Set(prev.wishlistedIds);
            if (wasWishlisted) ids.add(productId);
            else ids.delete(productId);
            return { ...prev, wishlistedIds: ids };
          });
          notify.error("Wishlist Error", result.error ?? "Could not update wishlist.");
        } else {
          notify.success(
            wasWishlisted ? "Removed from Wishlist" : "Saved to Wishlist",
            wasWishlisted ? "Piece removed from your archive." : "Piece saved to your archive."
          );
        }
      } finally {
        setState((prev) => {
          const pending = new Set(prev.pendingProductIds);
          pending.delete(productId);
          return { ...prev, pendingProductIds: pending };
        });
      }
    },
    [
      state.isAuthenticated,
      state.isLoading,
      state.pendingProductIds,
      state.wishlistedIds,
      pathname,
      router,
    ]
  );

  return (
    <WishlistContext.Provider
      value={{
        wishlistedIds: state.wishlistedIds,
        isAuthenticated: state.isAuthenticated,
        isLoading: state.isLoading,
        pendingProductIds: state.pendingProductIds,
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
