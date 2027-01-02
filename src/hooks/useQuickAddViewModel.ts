"use client";

import { useState } from "react";
import { useCart } from "@/components/providers/CartProvider";
import { notify } from "@/lib/notify";
import {
  getAvailableSizes,
  getProductStock,
  getSelectedVariantId,
  getStockStatus,
  isOneSize,
  type StockStatus,
} from "@/models/domain/productRules";
import type { Product, ProductColorId, ProductSize } from "@/models/types/product";

interface QuickAddState {
  selectedProduct: Product | null;
  selectedColorId: ProductColorId;
  selectedSize: ProductSize | null;
  isOpen: boolean;
}

const INITIAL_QUICK_ADD_STATE: QuickAddState = {
  selectedProduct: null,
  selectedColorId: "graphite",
  selectedSize: null,
  isOpen: false,
};

function pickPreferredSize(product: Product, colorId: ProductColorId): ProductSize | null {
  const available = getAvailableSizes(product, colorId);
  const inStockSize = available.find((size) => getProductStock(product, colorId, size) > 0);
  return inStockSize ?? available[0] ?? null;
}

export function useQuickAddViewModel() {
  const [state, setState] = useState<QuickAddState>(INITIAL_QUICK_ADD_STATE);
  const { addItem } = useCart();

  const { selectedProduct, selectedColorId, selectedSize, isOpen } = state;
  const activeSize = selectedProduct && isOneSize(selectedProduct) ? null : selectedSize;
  const currentStock = selectedProduct
    ? getProductStock(selectedProduct, selectedColorId, activeSize)
    : 0;
  const selectedVariantId = selectedProduct
    ? getSelectedVariantId(selectedProduct, selectedColorId, activeSize)
    : null;
  const stockStatus: StockStatus = getStockStatus(currentStock);

  const openQuickAdd = (product: Product, initialColorId?: ProductColorId) => {
    const colorId = initialColorId ?? product.colors[0]?.id ?? "graphite";
    if (isOneSize(product)) {
      if (getProductStock(product, colorId, null) <= 0) {
        notify.warning("Out of Stock", `${product.name} is currently out of stock.`);
        return;
      }
      addItem(product, null, 1, colorId);
      notify.success("Added to Bag", `${product.name} added to your bag.`);
      return;
    }

    setState({
      selectedProduct: product,
      selectedColorId: colorId,
      selectedSize: pickPreferredSize(product, colorId),
      isOpen: true,
    });
  };

  const handleSelectColor = (colorId: ProductColorId) => {
    setState((prev) => {
      if (!prev.selectedProduct) return { ...prev, selectedColorId: colorId };
      const available = getAvailableSizes(prev.selectedProduct, colorId);
      const keepCurrent = prev.selectedSize && available.includes(prev.selectedSize);
      return {
        ...prev,
        selectedColorId: colorId,
        selectedSize: keepCurrent
          ? prev.selectedSize
          : pickPreferredSize(prev.selectedProduct, colorId),
      };
    });
  };

  const closeQuickAdd = () => {
    setState((prev) => ({
      ...prev,
      isOpen: false,
      selectedProduct: null,
      selectedSize: null,
    }));
  };

  const confirmAdd = () => {
    if (!selectedProduct) return;
    const oneSize = isOneSize(selectedProduct);
    if (currentStock <= 0 || (!oneSize && !selectedSize)) {
      notify.warning(
        "Out of Stock",
        oneSize
          ? `${selectedProduct.name} is currently out of stock.`
          : "Selected size is currently unavailable."
      );
      return;
    }

    const sizeToAdd = oneSize ? null : selectedSize;
    addItem(selectedProduct, sizeToAdd, 1, selectedColorId);
    notify.success(
      "Added to Bag",
      sizeToAdd
        ? `${selectedProduct.name} (${sizeToAdd}) added to your bag.`
        : `${selectedProduct.name} added to your bag.`
    );
    closeQuickAdd();
  };

  return {
    selectedProduct,
    selectedColorId,
    selectedSize,
    isOpen,
    currentStock,
    selectedVariantId,
    stockStatus,
    setSelectedSize: (nextSize: ProductSize | null) =>
      setState((prev) => ({ ...prev, selectedSize: nextSize })),
    handleSelectColor,
    openQuickAdd,
    closeQuickAdd,
    confirmAdd,
  };
}
