"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import { Icon } from "@/components/atoms/Icon";
import { StockStatusBadge } from "@/components/atoms/StockStatusBadge";
import { ColorSelector } from "@/components/molecules/ColorSelector";
import { SizeSelector } from "@/components/molecules/SizeSelector";
import { cn, formatIDR } from "@/lib/utils";
import { getAvailableSizes, getProductColor, type StockStatus } from "@/models/domain/productRules";
import type { Product, ProductColorId, ProductSize } from "@/models/types/product";

export interface QuickAddModalProps {
  product: Product | null;
  selectedColorId: ProductColorId;
  isOpen: boolean;
  selectedSize: ProductSize | null;
  currentStock: number;
  selectedVariantId?: string | null;
  stockStatus: StockStatus;
  onSelectColor: (colorId: ProductColorId) => void;
  onSelectSize: (size: ProductSize) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export function QuickAddModal({
  product,
  selectedColorId,
  isOpen,
  selectedSize,
  currentStock,
  selectedVariantId,
  stockStatus,
  onSelectColor,
  onSelectSize,
  onClose,
  onConfirm,
}: QuickAddModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) onClose();
  };

  if (!product) return null;

  const activeColor = getProductColor(product, selectedColorId);
  const availableSizes = getAvailableSizes(product, selectedColorId);
  const isDisabled = !selectedSize || currentStock <= 0;
  const ctaLabel =
    currentStock <= 0 && selectedSize ? "OUT OF STOCK" : `ADD TO BAG — ${formatIDR(product.price)}`;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={onClose}
      onClick={handleBackdropClick}
      data-collection={product.collection}
      aria-label={`Choose size for ${product.name}`}
      className="fixed inset-0 z-50 m-auto max-h-[90dvh] w-[min(480px,calc(100%-32px))] overflow-auto border border-line bg-surface-raised p-6 text-ink backdrop:bg-black/65 backdrop:backdrop-blur-[3px] md:p-8"
    >
      <div className="mb-7 flex items-center justify-between gap-5 border-t border-line pt-5">
        <div>
          <p className="eyebrow flex items-center gap-2 text-muted before:block before:h-1.5 before:w-1.5 before:bg-[var(--accent)]">
            ZCORTÉ / {product.collection.toUpperCase()}
          </p>
          <h2 className="mt-1.5 text-[25px] font-bold tracking-[-0.035em]">{product.name}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close size selector"
          className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-muted hover:text-ink"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div className="mb-6 flex items-center gap-4 border-y border-line py-4">
        <div className="relative aspect-4/5 w-24 shrink-0 bg-surface md:w-28">
          <Image
            src={activeColor.images.front}
            alt={`${product.name} in ${activeColor.name}`}
            fill
            sizes="112px"
            className="object-contain"
          />
        </div>
        <div>
          <p className="text-base font-semibold">{formatIDR(product.price)}</p>
          <p className="mt-1 text-xs text-muted">Color: {activeColor.name}</p>
          <div className="mt-2">
            <StockStatusBadge stockStatus={stockStatus} currentStock={currentStock} compact />
          </div>
        </div>
      </div>

      <div className="mb-5">
        <div className="mb-2.5 flex gap-5 text-[10px] tracking-[0.08em]">
          COLOR <span className="tracking-normal text-muted">{activeColor.name}</span>
        </div>
        <ColorSelector
          colors={product.colors}
          selectedColorId={selectedColorId}
          onSelectColor={onSelectColor}
        />
      </div>

      <div>
        <div className="flex gap-5 text-[10px] tracking-[0.08em]">
          SIZE <span className="tracking-normal text-muted">{selectedSize ?? "Select a size"}</span>
        </div>
        <SizeSelector
          availableSizes={availableSizes}
          selectedSize={selectedSize ?? undefined}
          onSelectSize={onSelectSize}
          sizesWithStock={activeColor.stockBySize}
        />
      </div>

      <button
        type="button"
        disabled={isDisabled}
        onClick={onConfirm}
        data-variant-id={selectedVariantId ?? undefined}
        className={cn(
          "flex min-h-[54px] w-full cursor-pointer items-center justify-center px-[22px] py-[18px] text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors",
          isDisabled
            ? "cursor-not-allowed border border-line bg-muted/30 text-muted"
            : "bg-button text-button-text hover:bg-button-hover"
        )}
      >
        {ctaLabel}
      </button>
    </dialog>
  );
}
