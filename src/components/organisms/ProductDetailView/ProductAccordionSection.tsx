"use client";

import React from "react";
import { Product } from "@/models/types/product";
import { AccordionItem } from "@/components/molecules/AccordionItem";

export interface ProductAccordionSectionProps {
  product: Product;
}

const DEFAULT_CARE_TEXT =
  "Engineered technical fabrics. Machine wash cold with like colors. Do not bleach. Tumble dry low or hang dry. Do not iron directly on technical prints.";

export function ProductAccordionSection({ product }: ProductAccordionSectionProps) {
  const specEntries = Object.entries(product.specifications).filter(
    ([, value]) => value.trim().length > 0
  );
  const materialsText = product.specifications.materials.trim();
  const careText = product.specifications.care.trim();

  return (
    <div className="mt-8 border-b border-line">
      <AccordionItem title="SPECIFICATIONS" defaultOpen>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {specEntries.map(([key, value]) => (
            <div key={key}>
              <dt className="eyebrow text-muted">{key}</dt>
              <dd className="mt-0.5 text-xs text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </AccordionItem>

      <AccordionItem title="MATERIALS & CARE">
        <div className="space-y-2 text-xs leading-relaxed text-muted">
          {materialsText && <p className="text-ink">{materialsText}</p>}
          <p>{careText || DEFAULT_CARE_TEXT}</p>
        </div>
      </AccordionItem>

      <AccordionItem title="SHIPPING & RETURNS">
        <p className="text-xs leading-relaxed text-muted">
          Complimentary standard shipping on all orders. Express delivery available at checkout.
          30-day return policy for unworn items in original packaging with tags attached.
        </p>
      </AccordionItem>
    </div>
  );
}
