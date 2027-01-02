"use client";

import React from "react";
import {
  CheckoutFormData,
  CheckoutFormErrors,
  PaymentMethodId,
  PaymentMethodOption,
  SavedCheckoutAddress,
  ShippingMethodId,
  ShippingMethodOption,
} from "@/models/types/checkout";
import { CheckoutAddressFields } from "./CheckoutAddressFields";
import { CheckoutShippingFields } from "./CheckoutShippingFields";
import { CheckoutPaymentFields } from "./CheckoutPaymentFields";

export interface CheckoutFormSectionProps {
  form: CheckoutFormData;
  savedAddresses: SavedCheckoutAddress[];
  selectedAddressId: string | null;
  errors: CheckoutFormErrors;
  shippingMethods: ShippingMethodOption[];
  paymentMethods: PaymentMethodOption[];
  shippingMethodId: ShippingMethodId;
  paymentMethodId: PaymentMethodId;
  onUpdateField: <K extends keyof CheckoutFormData>(field: K, value: CheckoutFormData[K]) => void;
  onSelectSavedAddress: (addressId: string) => void;
  onSelectShipping: (id: ShippingMethodId) => void;
  onSelectPayment: (id: PaymentMethodId) => void;
}

export function CheckoutFormSection({
  form,
  savedAddresses,
  selectedAddressId,
  errors,
  shippingMethods,
  paymentMethods,
  shippingMethodId,
  paymentMethodId,
  onUpdateField,
  onSelectSavedAddress,
  onSelectShipping,
  onSelectPayment,
}: CheckoutFormSectionProps) {
  return (
    <div className="space-y-10">
      {savedAddresses.length > 0 && (
        <section
          aria-labelledby="saved-addresses-heading"
          className="border border-line bg-surface-raised p-5"
        >
          <p id="saved-addresses-heading" className="eyebrow text-muted">
            SAVED ADDRESSES (1-CLICK PREFILL)
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {savedAddresses.map((address) => {
              const isSelected = selectedAddressId === address.id;
              return (
                <button
                  key={address.id}
                  type="button"
                  onClick={() => onSelectSavedAddress(address.id)}
                  aria-pressed={isSelected}
                  className={`cursor-pointer border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-ink bg-surface text-ink"
                      : "border-line bg-surface-raised text-muted hover:border-ink/60 hover:text-ink"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{address.recipientName}</span>
                    {address.isDefault && (
                      <span className="text-[8px] font-semibold tracking-[0.12em] text-muted uppercase">
                        DEFAULT
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                    {address.street}, {address.city}, {address.province} {address.postalCode}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <CheckoutAddressFields form={form} errors={errors} onUpdateField={onUpdateField} />

      <CheckoutShippingFields
        shippingMethods={shippingMethods}
        shippingMethodId={shippingMethodId}
        onSelectShipping={onSelectShipping}
      />

      <CheckoutPaymentFields
        paymentMethods={paymentMethods}
        paymentMethodId={paymentMethodId}
        onSelectPayment={onSelectPayment}
      />
    </div>
  );
}
