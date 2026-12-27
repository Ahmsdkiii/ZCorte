"use client";

import type { FC, FormEvent } from "react";

export interface AddressFormValues {
  recipientName: string;
  phone: string;
  street: string;
  apartment: string;
  city: string;
  province: string;
  postalCode: string;
  isDefault: boolean;
}

interface AddressFormProps extends AddressFormValues {
  title?: string;
  submitLabel?: string;
  setRecipientName: (val: string) => void;
  setPhone: (val: string) => void;
  setStreet: (val: string) => void;
  setApartment: (val: string) => void;
  setCity: (val: string) => void;
  setProvince: (val: string) => void;
  setPostalCode: (val: string) => void;
  setIsDefault: (val: boolean) => void;
  isPending: boolean;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}

export const AddressCreateForm: FC<AddressFormProps> = ({
  title = "New Delivery Address",
  submitLabel = "SAVE ADDRESS",
  recipientName,
  setRecipientName,
  phone,
  setPhone,
  street,
  setStreet,
  apartment,
  setApartment,
  city,
  setCity,
  province,
  setProvince,
  postalCode,
  setPostalCode,
  isDefault,
  setIsDefault,
  isPending,
  onSubmit,
  onCancel,
}) => (
  <div className="mb-8 border border-line bg-surface-raised p-6">
    <div className="mb-4 flex items-center justify-between">
      <h3 className="text-sm font-semibold tracking-wide uppercase">{title}</h3>
      <button type="button" onClick={onCancel} className="text-xs text-muted hover:text-black">
        Cancel
      </button>
    </div>

    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <AddressInput
        id="addr-recipient"
        label="Recipient Name"
        required
        value={recipientName}
        onChange={setRecipientName}
      />
      <AddressInput
        id="addr-phone"
        label="Phone Number"
        required
        placeholder="081234567890"
        value={phone}
        onChange={setPhone}
      />
      <AddressInput
        id="addr-street"
        label="Street Address"
        required
        className="sm:col-span-2"
        placeholder="Jl. Sukajadi No. 123"
        value={street}
        onChange={setStreet}
      />
      <AddressInput
        id="addr-apartment"
        label="Apartment / Unit (Optional)"
        placeholder="Tower B Lt. 8"
        value={apartment}
        onChange={setApartment}
      />
      <AddressInput
        id="addr-city"
        label="City / Regency"
        required
        placeholder="Kota Bandung"
        value={city}
        onChange={setCity}
      />
      <AddressInput
        id="addr-province"
        label="Province"
        required
        placeholder="Jawa Barat"
        value={province}
        onChange={setProvince}
      />
      <AddressInput
        id="addr-postal"
        label="Postal Code (5 Digits)"
        required
        maxLength={5}
        placeholder="40162"
        value={postalCode}
        onChange={setPostalCode}
      />
      <div className="flex items-center gap-2 pt-2 sm:col-span-2">
        <input
          id="addr-default"
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="h-4 w-4 border-control accent-black"
        />
        <label htmlFor="addr-default" className="text-xs text-muted">
          Set as default delivery address
        </label>
      </div>
      <div className="pt-2 sm:col-span-2">
        <button
          type="submit"
          disabled={isPending}
          className="border border-black bg-black px-6 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-white hover:opacity-85 disabled:opacity-50"
        >
          {isPending ? "SAVING..." : submitLabel}
        </button>
      </div>
    </form>
  </div>
);

interface AddressInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
}

function AddressInput({ id, label, value, onChange, ...props }: AddressInputProps) {
  return (
    <div className={props.className}>
      <label htmlFor={id} className="block text-[10px] font-semibold uppercase text-muted">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...props}
        className="mt-1.5 w-full border border-control bg-surface px-3 py-2 text-xs focus:border-black focus:outline-none"
      />
    </div>
  );
}
