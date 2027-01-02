"use client";

import { useMemo, useState } from "react";
import type { OutfitSuggestion } from "@/models/domain/outfitRules";
import { getAvailableSizes, getProductStock } from "@/models/domain/productRules";
import type { ProductColorId, ProductSize } from "@/models/types/product";
import { useCartViewModel } from "@/hooks/useCartViewModel";
import { notify } from "@/lib/notify";

export interface OutfitItemSelection {
  colorId: ProductColorId;
  size: ProductSize | null;
}

interface OutfitUiState {
  selections: Record<string, OutfitItemSelection>;
  addedIds: Record<string, boolean>;
  addedAll: boolean;
}

export function useCompleteTheLookViewModel(suggestions: readonly OutfitSuggestion[]) {
  const { addItem, openCart } = useCartViewModel();

  const [state, setState] = useState<OutfitUiState>(() => {
    const selections: Record<string, OutfitItemSelection> = {};
    for (const s of suggestions) {
      selections[s.product.id] = {
        colorId: s.defaultColorId,
        size: s.defaultSize,
      };
    }
    return { selections, addedIds: {}, addedAll: false };
  });

  const getSelection = (suggestion: OutfitSuggestion): OutfitItemSelection =>
    state.selections[suggestion.product.id] ?? {
      colorId: suggestion.defaultColorId,
      size: suggestion.defaultSize,
    };

  const selectColor = (suggestion: OutfitSuggestion, colorId: ProductColorId) => {
    const { product } = suggestion;
    setState((prev) => {
      const current = prev.selections[product.id] ?? {
        colorId: suggestion.defaultColorId,
        size: suggestion.defaultSize,
      };
      if (product.sizes.length === 0) {
        return {
          ...prev,
          selections: { ...prev.selections, [product.id]: { colorId, size: null } },
        };
      }
      const available = getAvailableSizes(product, colorId);
      const nextSize =
        current.size && available.includes(current.size) ? current.size : (available[0] ?? null);
      return {
        ...prev,
        selections: { ...prev.selections, [product.id]: { colorId, size: nextSize } },
      };
    });
  };

  const selectSize = (productId: string, size: ProductSize) => {
    setState((prev) => {
      const current = prev.selections[productId];
      if (!current) return prev;
      return { ...prev, selections: { ...prev.selections, [productId]: { ...current, size } } };
    });
  };

  const handleQuickAdd = (suggestion: OutfitSuggestion) => {
    const { colorId, size } = getSelection(suggestion);
    if (getProductStock(suggestion.product, colorId, size) <= 0) {
      notify.warning("Out of Stock", `${suggestion.product.name} is currently out of stock.`);
      return;
    }
    addItem(suggestion.product, size, 1, colorId);
    notify.success(
      "Added to Bag",
      `${suggestion.product.name}${size ? ` (${size})` : ""} added to your bag.`
    );
    setState((prev) => ({
      ...prev,
      addedIds: { ...prev.addedIds, [suggestion.product.id]: true },
    }));
    window.setTimeout(() => {
      setState((prev) => ({
        ...prev,
        addedIds: { ...prev.addedIds, [suggestion.product.id]: false },
      }));
    }, 1600);
  };

  const handleAddAll = () => {
    let addedCount = 0;
    for (const suggestion of suggestions) {
      const { colorId, size } = getSelection(suggestion);
      if (getProductStock(suggestion.product, colorId, size) > 0) {
        addItem(suggestion.product, size, 1, colorId);
        addedCount += 1;
      }
    }
    if (addedCount > 0) {
      setState((prev) => ({ ...prev, addedAll: true }));
      openCart();
      notify.success(
        "Look Added to Bag",
        `${addedCount} piece${addedCount > 1 ? "s" : ""} added to your bag.`
      );
      window.setTimeout(() => setState((prev) => ({ ...prev, addedAll: false })), 1800);
    } else {
      notify.warning("Out of Stock", "No in-stock pieces available to add.");
    }
  };

  const totalBundlePrice = useMemo(
    () => suggestions.reduce((sum, s) => sum + s.product.price, 0),
    [suggestions]
  );

  return {
    getSelection,
    selectColor,
    selectSize,
    handleQuickAdd,
    handleAddAll,
    addedIds: state.addedIds,
    addedAll: state.addedAll,
    totalBundlePrice,
  };
}
