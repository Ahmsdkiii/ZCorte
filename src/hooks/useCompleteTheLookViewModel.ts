"use client";

import { useCallback, useMemo, useState } from "react";
import type { OutfitSuggestion } from "@/models/domain/outfitRules";
import { getAvailableSizes, getProductStock } from "@/models/domain/productRules";
import type { ProductColorId, ProductSize } from "@/models/types/product";
import { useCartViewModel } from "@/hooks/useCartViewModel";
import { notify } from "@/lib/notify";

export interface OutfitItemSelection {
  colorId: ProductColorId;
  size: ProductSize | null;
}

export function useCompleteTheLookViewModel(suggestions: readonly OutfitSuggestion[]) {
  const { addItem, openCart } = useCartViewModel();

  const [selections, setSelections] = useState<Record<string, OutfitItemSelection>>(() => {
    const initial: Record<string, OutfitItemSelection> = {};
    for (const s of suggestions) {
      initial[s.product.id] = {
        colorId: s.defaultColorId,
        size: s.defaultSize,
      };
    }
    return initial;
  });

  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [addedAll, setAddedAll] = useState(false);

  const getSelection = useCallback(
    (suggestion: OutfitSuggestion): OutfitItemSelection => {
      return (
        selections[suggestion.product.id] ?? {
          colorId: suggestion.defaultColorId,
          size: suggestion.defaultSize,
        }
      );
    },
    [selections]
  );

  const selectColor = useCallback((suggestion: OutfitSuggestion, colorId: ProductColorId) => {
    const { product } = suggestion;
    setSelections((prev) => {
      const current = prev[product.id] ?? {
        colorId: suggestion.defaultColorId,
        size: suggestion.defaultSize,
      };
      if (product.sizes.length === 0) {
        return { ...prev, [product.id]: { colorId, size: null } };
      }
      const available = getAvailableSizes(product, colorId);
      const nextSize =
        current.size && available.includes(current.size) ? current.size : (available[0] ?? null);
      return { ...prev, [product.id]: { colorId, size: nextSize } };
    });
  }, []);

  const selectSize = useCallback((productId: string, size: ProductSize) => {
    setSelections((prev) => {
      const current = prev[productId];
      if (!current) return prev;
      return { ...prev, [productId]: { ...current, size } };
    });
  }, []);

  const handleQuickAdd = useCallback(
    (suggestion: OutfitSuggestion) => {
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
      setAddedIds((prev) => ({ ...prev, [suggestion.product.id]: true }));
      window.setTimeout(() => {
        setAddedIds((prev) => ({ ...prev, [suggestion.product.id]: false }));
      }, 1600);
    },
    [addItem, getSelection]
  );

  const handleAddAll = useCallback(() => {
    let addedCount = 0;
    for (const suggestion of suggestions) {
      const { colorId, size } = getSelection(suggestion);
      if (getProductStock(suggestion.product, colorId, size) > 0) {
        addItem(suggestion.product, size, 1, colorId);
        addedCount += 1;
      }
    }
    if (addedCount > 0) {
      setAddedAll(true);
      openCart();
      notify.success(
        "Look Added to Bag",
        `${addedCount} piece${addedCount > 1 ? "s" : ""} added to your bag.`
      );
      window.setTimeout(() => setAddedAll(false), 1800);
    } else {
      notify.warning("Out of Stock", "No in-stock pieces available to add.");
    }
  }, [addItem, getSelection, openCart, suggestions]);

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
    addedIds,
    addedAll,
    totalBundlePrice,
  };
}
