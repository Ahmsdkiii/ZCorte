"use client";

import Image from "next/image";
import Link from "next/link";
import { QuantitySelector } from "@/components/molecules/QuantitySelector";
import { formatIDR } from "@/lib/utils";
import { getProductColor } from "@/models/domain/productRules";
import type { CartItem } from "@/models/types/cart";

interface CartDrawerItemRowProps {
  item: CartItem;
  maxStock: number;
  canIncrease: boolean;
  onClose: () => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemoveItem: (itemId: string) => void;
}

export function CartDrawerItemRow({
  item,
  maxStock,
  canIncrease,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
}: CartDrawerItemRowProps) {
  const color = getProductColor(item.product, item.colorId);

  return (
    <div
      role="listitem"
      data-collection={item.product.collection}
      className="relative flex gap-4 border-t border-line py-[26px]"
    >
      <div className="relative aspect-4/5 w-[86px] shrink-0 self-start bg-surface-raised">
        <Image
          src={color.images.front}
          alt={`${item.product.name} in ${color.name}`}
          fill
          sizes="86px"
          className="object-contain"
        />
      </div>

      <div className="flex-1">
        <p className="eyebrow flex items-center gap-2 text-[8px] text-muted before:block before:h-1.5 before:w-1.5 before:bg-[var(--accent)]">
          {item.product.collection.toUpperCase()}
        </p>
        <h3 className="my-[9px] text-[17px] font-bold tracking-[-0.025em]">
          <Link
            href={`/shop/${item.product.slug}`}
            onClick={onClose}
            className="transition-colors hover:underline"
          >
            {item.product.name}
          </Link>
        </h3>
        <p className="my-1 text-xs text-muted">
          Color: <strong className="text-ink">{color.name}</strong>
          {item.size ? (
            <>
              {" "}
              &middot; Size: <strong className="text-ink">{item.size}</strong>
            </>
          ) : (
            <> &middot; One Size</>
          )}
        </p>

        <div className="mt-[15px] flex items-center gap-4">
          <QuantitySelector
            quantity={item.quantity}
            onIncrease={() => {
              if (canIncrease) onUpdateQuantity(item.id, item.quantity + 1);
            }}
            onDecrease={() => onUpdateQuantity(item.id, item.quantity - 1)}
          />
          <button
            type="button"
            onClick={() => onRemoveItem(item.id)}
            className="cursor-pointer text-[10px] tracking-[0.08em] text-muted underline underline-offset-4 hover:text-ink"
          >
            REMOVE
          </button>
          {item.quantity >= maxStock && (
            <span className="text-[9px] font-medium text-amber-600">MAX STOCK REACHED</span>
          )}
        </div>
      </div>

      <div className="whitespace-nowrap text-[12px] font-medium text-ink">
        {formatIDR(item.product.price * item.quantity)}
      </div>
    </div>
  );
}
