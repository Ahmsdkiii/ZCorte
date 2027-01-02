"use client";

import { useMemo, useRef, useState } from "react";
import { Product, ProductColorId, ProductSize } from "@/models/types/product";
import { useCart } from "@/components/providers/CartProvider";
import { notify } from "@/lib/notify";
import {
  getAvailableSizes,
  getGalleryImages,
  getProductColor,
  getProductStock,
  getSelectedVariantId,
  getStockStatus,
  isOneSize,
  StockStatus,
} from "@/models/domain/productRules";

interface ProductDetailState {
  selectedColorId: ProductColorId;
  selectedSize: ProductSize | null;
  quantity: number;
  activeImageIndex: number;
  isFullscreen: boolean;
  errorMessage: string | null;
}

export function useProductDetailViewModel(product: Product) {
  const [state, setState] = useState<ProductDetailState>(() => ({
    selectedColorId: product.colors[0]?.id ?? "graphite",
    selectedSize: null,
    quantity: 1,
    activeImageIndex: 0,
    isFullscreen: false,
    errorMessage: null,
  }));
  const { addItem } = useCart();
  const sizeSectionRef = useRef<HTMLDivElement>(null);

  const activeColor = getProductColor(product, state.selectedColorId);
  const availableSizes = getAvailableSizes(product, state.selectedColorId);
  const galleryImages = getGalleryImages(product, state.selectedColorId);
  const oneSize = isOneSize(product);

  const { currentStock, selectedVariantId, stockStatus } = useMemo(() => {
    const sizeArg = oneSize ? null : state.selectedSize;
    const stock = getProductStock(product, state.selectedColorId, sizeArg);
    const variantId = getSelectedVariantId(product, state.selectedColorId, sizeArg);
    let status: StockStatus;
    if (!oneSize && !state.selectedSize) {
      const totalAvailable = availableSizes.reduce(
        (sum, s) => sum + getProductStock(product, state.selectedColorId, s),
        0
      );
      status = totalAvailable > 0 ? "in_stock" : "out_of_stock";
    } else {
      status = getStockStatus(stock);
    }
    return { currentStock: stock, selectedVariantId: variantId, stockStatus: status };
  }, [product, state.selectedColorId, state.selectedSize, oneSize, availableSizes]);

  const isAddToCartDisabled =
    (!oneSize && state.selectedSize !== null && currentStock <= 0) ||
    (oneSize && currentStock <= 0) ||
    state.quantity > currentStock;

  const handleSelectColor = (colorId: ProductColorId) => {
    const nextAvailable = getAvailableSizes(product, colorId);
    setState((prev) => ({
      ...prev,
      selectedColorId: colorId,
      errorMessage: null,
      selectedSize:
        prev.selectedSize && !nextAvailable.includes(prev.selectedSize) ? null : prev.selectedSize,
      activeImageIndex: prev.activeImageIndex >= 2 ? 0 : prev.activeImageIndex,
    }));
  };

  const handleSelectSize = (size: ProductSize) => {
    const sizeStock = getProductStock(product, state.selectedColorId, size);
    setState((prev) => ({
      ...prev,
      selectedSize: size,
      errorMessage: null,
      quantity: sizeStock > 0 && prev.quantity > sizeStock ? sizeStock : prev.quantity,
    }));
  };

  const handleChangeQuantity = (newQty: number) => {
    const maxQty = Math.max(1, currentStock > 0 ? currentStock : 10);
    const clamped = Math.min(Math.max(1, newQty), maxQty);
    setState((prev) => ({ ...prev, quantity: clamped }));
  };

  const handleAddToBag = () => {
    if (!oneSize && !state.selectedSize) {
      const msg = "Please select a size before adding to your bag.";
      setState((prev) => ({ ...prev, errorMessage: msg }));
      notify.warning("Select a Size", msg);
      sizeSectionRef.current?.focus();
      return;
    }
    if (currentStock <= 0) {
      const msg = "This variant is currently out of stock.";
      setState((prev) => ({ ...prev, errorMessage: msg }));
      notify.error("Out of Stock", msg);
      return;
    }
    if (state.quantity > currentStock) {
      const msg = `Only ${currentStock} item(s) available in this variant.`;
      setState((prev) => ({ ...prev, errorMessage: msg }));
      notify.warning("Limited Stock", msg);
      return;
    }

    addItem(product, oneSize ? null : state.selectedSize, state.quantity, state.selectedColorId);
    setState((prev) => ({ ...prev, errorMessage: null }));
    notify.success(
      "Added to Bag",
      `${product.name}${state.selectedSize ? ` (${state.selectedSize})` : ""} × ${state.quantity}`
    );
  };

  return {
    selectedColorId: state.selectedColorId,
    activeColor,
    selectedSize: state.selectedSize,
    availableSizes,
    oneSize,
    quantity: state.quantity,
    setQuantity: handleChangeQuantity,
    activeImageIndex: state.activeImageIndex,
    isFullscreen: state.isFullscreen,
    errorMessage: state.errorMessage,
    galleryImages,
    currentStock,
    selectedVariantId,
    stockStatus,
    isAddToCartDisabled,
    sizeSectionRef,
    handleSelectColor,
    handleSelectSize,
    handleAddToBag,
    nextImage: () =>
      setState((prev) => ({
        ...prev,
        activeImageIndex: (prev.activeImageIndex + 1) % galleryImages.length,
      })),
    prevImage: () =>
      setState((prev) => ({
        ...prev,
        activeImageIndex: (prev.activeImageIndex - 1 + galleryImages.length) % galleryImages.length,
      })),
    setActiveImageIndex: (activeImageIndex: number) =>
      setState((prev) => ({ ...prev, activeImageIndex })),
    setIsFullscreen: (isFullscreen: boolean) => setState((prev) => ({ ...prev, isFullscreen })),
  };
}

export type ProductDetailViewModel = ReturnType<typeof useProductDetailViewModel>;
