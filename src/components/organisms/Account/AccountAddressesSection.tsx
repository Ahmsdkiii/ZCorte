"use client";

import { useEffect, useState } from "react";
import type { FC, FormEvent } from "react";
import type { AddressDTO } from "@/models/types/account";
import {
  AddressCreateForm,
  type AddressFormValues,
} from "@/components/organisms/Account/AddressCreateForm";

interface AddressMutationValues extends AddressFormValues {
  addressId?: string;
}

interface AccountAddressesSectionProps {
  addresses: AddressDTO[];
  isPending: boolean;
  message: string | null;
  error: string | null;
  isAddingAddress: boolean;
  setIsAddingAddress: (open: boolean) => void;
  editingAddress: string | null;
  setEditingAddress: (id: string | null) => void;
  onCreateAddress: (data: Omit<AddressMutationValues, "addressId">) => void;
  onUpdateAddress: (data: AddressMutationValues & { addressId: string }) => void;
  onSetDefault: (id: string) => void;
  onDelete: (id: string) => void;
}

const emptyForm: AddressFormValues = {
  recipientName: "",
  phone: "",
  street: "",
  apartment: "",
  city: "",
  province: "",
  postalCode: "",
  isDefault: false,
};

export const AccountAddressesSection: FC<AccountAddressesSectionProps> = ({
  addresses,
  isPending,
  message,
  error,
  isAddingAddress,
  setIsAddingAddress,
  editingAddress,
  setEditingAddress,
  onCreateAddress,
  onUpdateAddress,
  onSetDefault,
  onDelete,
}) => {
  const [form, setForm] = useState<AddressFormValues>(emptyForm);
  const activeEdit = addresses.find((address) => address.id === editingAddress);

  useEffect(() => {
    if (!activeEdit) return;
    setForm({
      recipientName: activeEdit.recipientName,
      phone: activeEdit.phone,
      street: activeEdit.street,
      apartment: activeEdit.apartment ?? "",
      city: activeEdit.city,
      province: activeEdit.province,
      postalCode: activeEdit.postalCode,
      isDefault: activeEdit.isDefault,
    });
  }, [activeEdit]);

  const updateField = (field: keyof AddressFormValues, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (editingAddress) {
      onUpdateAddress({ ...form, addressId: editingAddress });
      return;
    }
    onCreateAddress(form);
  };

  const closeForm = () => {
    setIsAddingAddress(false);
    setEditingAddress(null);
    setForm(emptyForm);
  };

  const openEdit = (address: AddressDTO) => {
    setIsAddingAddress(false);
    setEditingAddress(address.id);
  };

  const isFormOpen = isAddingAddress || editingAddress !== null;

  return (
    <section aria-labelledby="addresses-heading">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="addresses-heading" className="text-xl font-medium tracking-tight">
            Saved Addresses
          </h2>
          <p className="mt-1 text-xs text-muted">
            Manage your delivery destinations for rapid checkout.
          </p>
        </div>
        {!isFormOpen && (
          <button
            type="button"
            onClick={() => {
              setForm(emptyForm);
              setIsAddingAddress(true);
            }}
            className="border border-black bg-black px-4 py-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-white hover:opacity-85"
          >
            + ADD ADDRESS
          </button>
        )}
      </div>

      {message && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800"
        >
          {message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {isFormOpen && (
        <AddressCreateForm
          title={editingAddress ? "Edit Delivery Address" : undefined}
          submitLabel={editingAddress ? "UPDATE ADDRESS" : undefined}
          {...form}
          setRecipientName={(value) => updateField("recipientName", value)}
          setPhone={(value) => updateField("phone", value)}
          setStreet={(value) => updateField("street", value)}
          setApartment={(value) => updateField("apartment", value)}
          setCity={(value) => updateField("city", value)}
          setProvince={(value) => updateField("province", value)}
          setPostalCode={(value) => updateField("postalCode", value)}
          setIsDefault={(value) => updateField("isDefault", value)}
          isPending={isPending}
          onSubmit={handleSubmit}
          onCancel={closeForm}
        />
      )}

      {addresses.length === 0 ? (
        <div className="border border-dashed border-line p-8 text-center">
          <p className="text-sm font-medium text-black">No addresses saved yet</p>
          <p className="mt-1 text-xs text-muted">
            Add your primary shipping destination to enjoy seamless ordering.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {addresses.map((address) => (
            <div
              key={address.id}
              className={`flex flex-col justify-between border p-5 transition-colors ${address.isDefault ? "border-black bg-surface-raised" : "border-line bg-surface"}`}
            >
              <div>
                <div className="mb-3 flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wider text-black uppercase">
                    {address.recipientName}
                  </span>
                  {address.isDefault && (
                    <span className="border border-black bg-black px-2 py-0.5 text-[8px] font-bold tracking-widest text-white uppercase">
                      DEFAULT
                    </span>
                  )}
                </div>
                <div className="space-y-1 text-xs leading-relaxed text-muted">
                  <p>{address.phone}</p>
                  <p className="text-black">{address.street}</p>
                  {address.apartment && <p>{address.apartment}</p>}
                  <p>
                    {address.city}, {address.province} {address.postalCode}
                  </p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-line/60 pt-3">
                {!address.isDefault ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onSetDefault(address.id)}
                    className="text-[10px] font-semibold tracking-wider text-muted underline underline-offset-4 hover:text-black"
                  >
                    Set as default
                  </button>
                ) : (
                  <span className="text-[10px] text-muted">Primary Address</span>
                )}
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => openEdit(address)}
                    className="text-[10px] tracking-wider text-muted uppercase hover:text-black"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onDelete(address.id)}
                    className="text-[10px] tracking-wider text-red-600 uppercase hover:text-red-800"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
