"use client";

import React, { useState } from "react";
import { Ruler } from "lucide-react";
import { StockStatusBadge } from "@/components/atoms/StockStatusBadge";
import { ColorSelector } from "@/components/molecules/ColorSelector";
import { SizeSelector } from "@/components/molecules/SizeSelector";
import { ProductPurchasePanel } from "@/components/organisms/ProductDetailView/ProductPurchasePanel";
import { SmartSizeModal } from "@/components/organisms/ProductDetailView/SmartSizeModal";
import { formatIDR } from "@/lib/utils";
import type { StockStatus } from "@/models/domain/productRules";
import type {
  Product,
  ProductColorId,
  ProductColorVariant,
  ProductSize,
} from "@/models/types/product";

export interface ProductInfoSectionProps {
  product: Product;
  activeColor: ProductColorVariant;
  selectedColorId: ProductColorId;
  selectedSize: ProductSize | null;
  availableSizes: ProductSize[];
  oneSize: boolean;
  quantity: number;
  currentStock: number;
  selectedVariantId: string | null;
  stockStatus: StockStatus;
  isAddToCartDisabled: boolean;
  errorMessage: string | null;
  sizeSectionRef?: React.RefObject<HTMLDivElement | null>;
  onSelectColor: (colorId: ProductColorId) => void;
  onSelectSize: (size: ProductSize) => void;
  onChangeQuantity: (qty: number) => void;
  onAddToBag: () => void;
}

export function ProductInfoSection({
  product,
  activeColor,
  selectedColorId,
  selectedSize,
  availableSizes,
  oneSize,
  quantity,
  currentStock,
  selectedVariantId,
  stockStatus,
  isAddToCartDisabled,
  errorMessage,
  sizeSectionRef,
  onSelectColor,
  onSelectSize,
  onChangeQuantity,
  onAddToBag,
}: ProductInfoSectionProps) {
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const sizeHeading = oneSize
    ? "SIZE / ONE SIZE"
    : selectedSize
      ? `SIZE / ${selectedSize}`
      : "SIZE — SELECT SIZE";

  return (
    <div className="flex flex-col">
      <div className="border-b border-line pb-6">
        <div className="flex items-center justify-between gap-4">
          <span className="eyebrow inline-block border-l-3 border-l-[var(--accent)] pl-2 text-ink uppercase">
            {product.collection}
          </span>
          <StockStatusBadge
            stockStatus={stockStatus}
            currentStock={currentStock}
            inStockLabel={oneSize || selectedSize ? "IN STOCK" : "AVAILABLE"}
          />
        </div>

        <h1 className="mt-3 font-display text-[clamp(28px,4vw,44px)] font-bold tracking-[-0.04em] text-ink uppercase">
          {product.name}
        </h1>
        <p className="mt-2 text-sm font-medium text-ink">{formatIDR(product.price)}</p>
      </div>

      <div className="border-b border-line py-6">
        <p className="text-xs leading-relaxed text-muted">{product.description}</p>
      </div>

      <div className="border-b border-line py-6">
        <span className="eyebrow block text-muted">COLOR / {activeColor.name}</span>
        <div className="mt-3">
          <ColorSelector
            colors={product.colors}
            selectedColorId={selectedColorId}
            onSelectColor={onSelectColor}
          />
        </div>
      </div>

      <div ref={sizeSectionRef} tabIndex={-1} className="border-b border-line py-6 outline-none">
        <div className="flex items-center justify-between gap-2">
          <span className="eyebrow text-muted">{sizeHeading}</span>
          <button
            type="button"
            onClick={() => setIsSizeGuideOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-ink uppercase underline underline-offset-4 transition-colors hover:text-muted"
          >
            <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
            Find My Size
          </button>
        </div>
        {!oneSize && (
          <div className="mt-3">
            <SizeSelector
              availableSizes={availableSizes}
              selectedSize={selectedSize ?? undefined}
              onSelectSize={onSelectSize}
              sizesWithStock={activeColor.stockBySize}
              className="my-0 mb-0"
            />
          </div>
        )}
      </div>

      <ProductPurchasePanel
        productId={product.id}
        productName={product.name}
        unitPrice={product.price}
        oneSize={oneSize}
        selectedSize={selectedSize}
        quantity={quantity}
        currentStock={currentStock}
        selectedVariantId={selectedVariantId}
        stockStatus={stockStatus}
        isAddToCartDisabled={isAddToCartDisabled}
        errorMessage={errorMessage}
        onChangeQuantity={onChangeQuantity}
        onAddToBag={onAddToBag}
      />

      <SmartSizeModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        productId={product.id}
        productName={product.name}
        colorName={activeColor.name}
        onApplySize={onSelectSize}
      />
    </div>
  );
}
