"use client";

import { WishlistButton } from "@/components/atoms/WishlistButton";
import { QuantitySelector } from "@/components/molecules/QuantitySelector";
import { cn, formatIDR } from "@/lib/utils";
import type { StockStatus } from "@/models/domain/productRules";
import type { ProductSize } from "@/models/types/product";

interface ProductPurchasePanelProps {
  productId: string;
  productName: string;
  unitPrice: number;
  oneSize: boolean;
  selectedSize: ProductSize | null;
  quantity: number;
  currentStock: number;
  selectedVariantId: string | null;
  stockStatus: StockStatus;
  isAddToCartDisabled: boolean;
  errorMessage: string | null;
  onChangeQuantity: (qty: number) => void;
  onAddToBag: () => void;
}

export function ProductPurchasePanel({
  productId,
  productName,
  unitPrice,
  oneSize,
  selectedSize,
  quantity,
  currentStock,
  selectedVariantId,
  stockStatus,
  isAddToCartDisabled,
  errorMessage,
  onChangeQuantity,
  onAddToBag,
}: ProductPurchasePanelProps) {
  const isSelectedOutOfStock = stockStatus === "out_of_stock" && Boolean(oneSize || selectedSize);

  return (
    <>
      <div className="border-b border-line py-6">
        <div className="flex items-center justify-between">
          <span className="eyebrow text-muted">QUANTITY</span>
          {currentStock > 0 && (
            <span className="text-[10px] tracking-[0.06em] text-muted">
              {currentStock} available
            </span>
          )}
        </div>
        <div className="mt-3">
          <QuantitySelector
            quantity={quantity}
            onIncrease={() => onChangeQuantity(quantity + 1)}
            onDecrease={() => onChangeQuantity(Math.max(1, quantity - 1))}
          />
        </div>
      </div>

      {errorMessage && (
        <p
          className="mt-4 border-l-2 border-red-600 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700"
          role="alert"
        >
          {errorMessage}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          onClick={onAddToBag}
          disabled={isAddToCartDisabled}
          data-variant-id={selectedVariantId ?? undefined}
          className={cn(
            "flex min-h-12 w-full cursor-pointer items-center justify-center px-6 py-4 text-xs font-semibold tracking-[0.08em] uppercase transition-colors",
            isAddToCartDisabled
              ? "cursor-not-allowed border border-line bg-muted/30 text-muted"
              : "bg-button text-button-text hover:bg-button-hover"
          )}
        >
          {isSelectedOutOfStock
            ? "OUT OF STOCK"
            : `ADD TO BAG • ${formatIDR(unitPrice * quantity)}`}
        </button>

        <WishlistButton
          productId={productId}
          productName={productName}
          variant="pdp"
          className="w-full"
        />
      </div>
    </>
  );
}

