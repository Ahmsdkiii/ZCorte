import type { FC } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { AssistantProductCardDTO } from "@/models/types/assistant";
import { formatIDR } from "@/lib/utils";

interface ChatProductCardProps {
  product: AssistantProductCardDTO;
  onNavigate?: () => void;
}

export const ChatProductCard: FC<ChatProductCardProps> = ({ product, onNavigate }) => {
  return (
    <article className="flex gap-3 border border-line bg-surface p-2.5 transition-colors hover:border-ink">
      <div className="relative h-20 w-16 shrink-0 overflow-hidden border border-line bg-surface-raised">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="64px"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[9px] text-muted">
            NO IMG
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="eyebrow text-[8px] text-muted">{product.collectionName}</span>
            <span
              className={`px-1.5 py-0.5 text-[8px] font-bold tracking-wider uppercase ${
                product.inStock
                  ? "bg-emerald-50 text-status-success"
                  : "bg-red-50 text-status-error"
              }`}
            >
              {product.inStock ? "In Stock" : "Sold Out"}
            </span>
          </div>
          <h4 className="mt-0.5 truncate text-xs font-bold tracking-tight uppercase text-ink">
            {product.name}
          </h4>
          <p className="mt-0.5 text-xs font-semibold tabular-nums text-ink">
            {formatIDR(product.price)}
          </p>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="truncate text-[10px] text-muted">
            {product.availableSizes.length > 0
              ? `Sizes: ${product.availableSizes.join(", ")}`
              : "Currently unavailable"}
          </span>
          <Link
            href={`/shop/${product.slug}`}
            onClick={onNavigate}
            className="inline-flex shrink-0 items-center gap-1 border-b border-ink text-[9px] font-semibold tracking-[0.12em] uppercase text-ink hover:opacity-75"
          >
            <span>Open Product</span>
            <ArrowUpRight size={11} />
          </Link>
        </div>
      </div>
    </article>
  );
};
