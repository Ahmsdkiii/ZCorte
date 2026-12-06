"use client";

import { useMemo, useState } from "react";
import { Product, ProductColorId, ProductSize } from "@/models/types/product";
import { useCart } from "@/components/providers/CartProvider";
import { notify } from "@/lib/notify";
import {
  getAvailableSizes,
  getProductStock,
  getSelectedVariantId,
  isOneSize,
  StockStatus,
  getStockStatus,
} from "@/models/domain/productRules";

export function useQuickAddViewModel() {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedColorId, setSelectedColorId] = useState<ProductColorId>("graphite");
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { addItem } = useCart();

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
    const available = getAvailableSizes(product, colorId);
    // Find first size that has stock > 0
    const inStockSize = available.find((s) => getProductStock(product, colorId, s) > 0);

    setSelectedProduct(product);
    setSelectedColorId(colorId);
    setSelectedSize(inStockSize ?? available[0] ?? null);
    setIsOpen(true);
  };

  const handleSelectColor = (colorId: ProductColorId) => {
    setSelectedColorId(colorId);
    if (selectedProduct) {
      const available = getAvailableSizes(selectedProduct, colorId);
      const inStockSize = available.find((s) => getProductStock(selectedProduct, colorId, s) > 0);
      if (selectedSize && !available.includes(selectedSize)) {
        setSelectedSize(inStockSize ?? available[0] ?? null);
      }
    }
  };

  const closeQuickAdd = () => {
    setIsOpen(false);
    setSelectedProduct(null);
    setSelectedSize(null);
  };

  const currentStock = useMemo(() => {
    if (!selectedProduct) return 0;
    return getProductStock(
      selectedProduct,
      selectedColorId,
      isOneSize(selectedProduct) ? null : selectedSize
    );
  }, [selectedProduct, selectedColorId, selectedSize]);

  const selectedVariantId = useMemo(() => {
    if (!selectedProduct) return null;
    return getSelectedVariantId(
      selectedProduct,
      selectedColorId,
      isOneSize(selectedProduct) ? null : selectedSize
    );
  }, [selectedProduct, selectedColorId, selectedSize]);

  const stockStatus: StockStatus = useMemo(() => {
    return getStockStatus(currentStock);
  }, [currentStock]);

  const confirmAdd = () => {
    if (!selectedProduct) return;
    if (isOneSize(selectedProduct)) {
      if (currentStock <= 0) {
        notify.warning("Out of Stock", `${selectedProduct.name} is currently out of stock.`);
        return;
      }
      addItem(selectedProduct, null, 1, selectedColorId);
      notify.success("Added to Bag", `${selectedProduct.name} added to your bag.`);
      closeQuickAdd();
      return;
    }
    if (selectedSize && currentStock > 0) {
      addItem(selectedProduct, selectedSize, 1, selectedColorId);
      notify.success(
        "Added to Bag",
        `${selectedProduct.name} (${selectedSize}) added to your bag.`
      );
      closeQuickAdd();
    } else {
      notify.warning("Out of Stock", "Selected size is currently unavailable.");
    }
  };

  return {
    selectedProduct,
    selectedColorId,
    selectedSize,
    isOpen,
    currentStock,
    selectedVariantId,
    stockStatus,
    setSelectedSize,
    handleSelectColor,
    openQuickAdd,
    closeQuickAdd,
    confirmAdd,
  };
}
