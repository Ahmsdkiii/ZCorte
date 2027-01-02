"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { Icon } from "@/components/atoms/Icon";
import { useCartViewModel } from "@/hooks/useCartViewModel";
import { formatIDR } from "@/lib/utils";
import { CartDrawerItemRow } from "./CartDrawerItemRow";

export function CartDrawer() {
  const {
    items,
    isOpen,
    totalCount,
    subtotal,
    closeCart,
    removeItem,
    updateQuantity,
    getItemMaxStock,
    canIncreaseQuantity,
  } = useCartViewModel();

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) closeCart();
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={closeCart}
      onCancel={closeCart}
      onClick={handleBackdropClick}
      aria-label="Shopping bag"
      className="fixed inset-y-0 right-0 left-auto z-50 m-0 flex h-dvh max-h-dvh w-[min(560px,100%)] max-w-full flex-col overflow-auto border-0 border-l border-line bg-surface p-5 text-ink animate-drawer-enter backdrop:bg-black/60 backdrop:backdrop-blur-xs md:p-8"
    >
      <div className="mb-7 flex items-center justify-between gap-5 border-b border-line pb-5">
        <div className="flex items-center gap-3">
          <h2 className="text-[25px] font-bold tracking-[-0.035em] uppercase">YOUR BAG</h2>
          <span className="text-xs font-semibold text-muted" aria-live="polite">
            ({totalCount} {totalCount === 1 ? "ITEM" : "ITEMS"})
          </span>
        </div>
        <button
          type="button"
          onClick={closeCart}
          aria-label="Close shopping bag"
          className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-ink hover:opacity-70"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="mx-auto max-w-[650px] py-[35px] text-center md:py-[50px]">
            <p className="eyebrow text-muted">ZCORTÉ / SHOPPING BAG</p>
            <h2 className="my-6 text-[32px] uppercase md:text-[38px]">YOUR BAG IS EMPTY.</h2>
            <p className="mx-auto mb-7 max-w-[420px] text-xs leading-relaxed text-muted">
              Explore ZCorté equipment and technical apparel engineered for readiness, movement, and
              durability.
            </p>
            <button
              type="button"
              onClick={closeCart}
              className="mx-auto flex min-h-[54px] w-full max-w-[320px] cursor-pointer items-center justify-center bg-button px-[22px] py-[18px] text-[11px] font-semibold tracking-[0.08em] text-button-text hover:bg-button-hover"
            >
              EXPLORE CATALOG
            </button>
          </div>
        ) : (
          <div role="list" aria-label="Items in bag">
            {items.map((item) => (
              <CartDrawerItemRow
                key={item.id}
                item={item}
                maxStock={getItemMaxStock(item)}
                canIncrease={canIncreaseQuantity(item)}
                onClose={closeCart}
                onUpdateQuantity={updateQuantity}
                onRemoveItem={removeItem}
              />
            ))}
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="mt-4 border-t border-line pt-5 md:pt-7">
          <div className="my-4 flex justify-between border-t border-line pt-5 text-[13px]">
            <span>SUBTOTAL</span>
            <strong className="font-semibold text-ink" aria-live="polite">
              {formatIDR(subtotal)}
            </strong>
          </div>
          <p className="text-[11px] leading-[1.7] tracking-[0.015em] text-muted">
            Crafted in Bandung, West Java &middot; High-spec Indonesian technical textile &middot;
            Small-batch production
          </p>
          <Link
            href="/checkout"
            onClick={closeCart}
            className="mt-5 mb-2 flex min-h-[54px] w-full cursor-pointer items-center justify-center bg-button px-[22px] py-[18px] text-[11px] font-semibold tracking-[0.08em] text-button-text transition-colors hover:bg-button-hover"
          >
            PROCEED TO CHECKOUT ↗
          </Link>
          <button
            type="button"
            onClick={closeCart}
            className="mx-auto mt-2 block cursor-pointer py-2 text-[10px] tracking-[0.08em] text-muted underline underline-offset-4 hover:text-ink"
          >
            CONTINUE EXPLORING
          </button>
        </div>
      )}
    </dialog>
  );
}
