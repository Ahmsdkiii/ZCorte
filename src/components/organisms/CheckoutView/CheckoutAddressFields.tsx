"use client";

import React from "react";
import { CheckoutTextField } from "@/components/molecules/CheckoutTextField";
import type { CheckoutFormData, CheckoutFormErrors } from "@/models/types/checkout";

interface CheckoutAddressFieldsProps {
  form: CheckoutFormData;
  errors: CheckoutFormErrors;
  onUpdateField: <K extends keyof CheckoutFormData>(field: K, value: CheckoutFormData[K]) => void;
}

export function CheckoutAddressFields({ form, errors, onUpdateField }: CheckoutAddressFieldsProps) {
  return (
    <section aria-labelledby="checkout-contact-heading" className="border-t border-line pt-7">
      <span className="eyebrow block text-muted">01 / CONTACT &amp; DELIVERY ADDRESS</span>
      <h2
        id="checkout-contact-heading"
        className="mt-2 mb-6 text-[22px] tracking-[-0.03em] text-ink uppercase md:text-[26px]"
      >
        DISPATCH COORDINATES
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <CheckoutTextField
          id="checkout-email"
          label="EMAIL ADDRESS *"
          type="email"
          value={form.email}
          placeholder="client@domain.com"
          error={errors.email}
          className="md:col-span-2"
          onChange={(val) => onUpdateField("email", val)}
        />
        <CheckoutTextField
          id="checkout-firstName"
          label="FIRST NAME *"
          value={form.firstName}
          placeholder="First name"
          error={errors.firstName}
          onChange={(val) => onUpdateField("firstName", val)}
        />
        <CheckoutTextField
          id="checkout-lastName"
          label="LAST NAME *"
          value={form.lastName}
          placeholder="Last name"
          error={errors.lastName}
          onChange={(val) => onUpdateField("lastName", val)}
        />
        <CheckoutTextField
          id="checkout-phone"
          label="PHONE NUMBER *"
          type="tel"
          value={form.phone}
          placeholder="+62 812 3456 7890"
          error={errors.phone}
          className="md:col-span-2"
          onChange={(val) => onUpdateField("phone", val)}
        />
        <CheckoutTextField
          id="checkout-address"
          label="STREET ADDRESS *"
          value={form.address}
          placeholder="Jl. Dago No. 120, Coblong"
          error={errors.address}
          className="md:col-span-2"
          onChange={(val) => onUpdateField("address", val)}
        />
        <CheckoutTextField
          id="checkout-apartment"
          label="APARTMENT / SUITE / UNIT (OPTIONAL)"
          value={form.apartment}
          placeholder="Studio 4A"
          className="md:col-span-2"
          onChange={(val) => onUpdateField("apartment", val)}
        />
        <CheckoutTextField
          id="checkout-city"
          label="CITY *"
          value={form.city}
          placeholder="Bandung"
          error={errors.city}
          onChange={(val) => onUpdateField("city", val)}
        />
        <div className="grid grid-cols-2 gap-3">
          <CheckoutTextField
            id="checkout-province"
            label="PROVINCE *"
            value={form.province}
            placeholder="Jawa Barat"
            error={errors.province}
            onChange={(val) => onUpdateField("province", val)}
          />
          <CheckoutTextField
            id="checkout-postalCode"
            label="POSTAL CODE *"
            value={form.postalCode}
            placeholder="40132"
            error={errors.postalCode}
            onChange={(val) => onUpdateField("postalCode", val)}
          />
        </div>
      </div>
    </section>
  );
}
