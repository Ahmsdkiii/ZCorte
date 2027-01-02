"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Product, ProductColorId, ProductSize } from "@/models/types/product";
import { CartItem } from "@/models/types/cart";
import {
  calculateBagSummary,
  updateBagItemQuantity,
  upsertBagItem,
} from "@/models/domain/cartRules";
import { getProductStock } from "@/models/domain/productRules";

interface CartContextType {
  items: CartItem[];
  isOpen: boolean;
  totalCount: number;
  subtotal: number;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (
    product: Product,
    size: ProductSize | null,
    quantity?: number,
    colorId?: ProductColorId
  ) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
}

interface CartStoreState {
  items: CartItem[];
  isOpen: boolean;
  hasLoaded: boolean;
}

const CartContext = createContext<CartContextType | null>(null);

const STORAGE_KEY = "zcorte_cart_v1";
const LEGACY_STORAGE_KEY = "apex_cart_session_v2";

function loadSavedCartItems(): CartItem[] {
  try {
    let saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        saved = legacy;
        localStorage.setItem(STORAGE_KEY, legacy);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

function persistCartItems(items: readonly CartItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode restrictions; in-memory bag remains active.
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CartStoreState>({
    items: [],
    isOpen: false,
    hasLoaded: false,
  });

  useEffect(() => {
    setState((prev) => ({ ...prev, items: loadSavedCartItems(), hasLoaded: true }));
  }, []);

  useEffect(() => {
    if (!state.hasLoaded) return;
    persistCartItems(state.items);
  }, [state.items, state.hasLoaded]);

  const value = useMemo<CartContextType>(() => {
    const { totalCount, subtotal } = calculateBagSummary(state.items);

    return {
      items: state.items,
      isOpen: state.isOpen,
      totalCount,
      subtotal,
      openCart: () => setState((prev) => ({ ...prev, isOpen: true })),
      closeCart: () => setState((prev) => ({ ...prev, isOpen: false })),
      toggleCart: () => setState((prev) => ({ ...prev, isOpen: !prev.isOpen })),
      addItem: (
        product,
        size,
        quantity = 1,
        colorId: ProductColorId = product.colors[0]?.id ?? "graphite"
      ) => {
        if (getProductStock(product, colorId, size) <= 0) return;
        setState((prev) => ({
          ...prev,
          items: upsertBagItem(prev.items, product, size, quantity, colorId),
          isOpen: true,
        }));
      },
      removeItem: (itemId) =>
        setState((prev) => ({ ...prev, items: prev.items.filter((i) => i.id !== itemId) })),
      updateQuantity: (itemId, quantity) =>
        setState((prev) => ({
          ...prev,
          items: updateBagItemQuantity(prev.items, itemId, quantity),
        })),
      clearCart: () => setState((prev) => ({ ...prev, items: [] })),
    };
  }, [state.items, state.isOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a <CartProvider>");
  }
  return context;
}
