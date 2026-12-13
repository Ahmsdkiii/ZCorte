"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { placeOrderAction } from "@/actions/order.actions";
import { useCartViewModel } from "./useCartViewModel";
import { notify } from "@/lib/notify";
import {
  CheckoutFormData,
  CheckoutFormErrors,
  PaymentMethodId,
  PaymentMethodOption,
  ShippingMethodId,
  ShippingMethodOption,
} from "@/models/types/checkout";

export const SHIPPING_METHODS: [ShippingMethodOption, ...ShippingMethodOption[]] = [
  {
    id: "standard",
    label: "Standard Ground Dispatch",
    eta: "3–5 Business Days",
    price: 0,
    description: "Complimentary tracked regional dispatch for all ZCorté apparel & equipment.",
  },
  {
    id: "express",
    label: "Express Priority Courier",
    eta: "1–2 Business Days",
    price: 45000,
    description: "Expedited air & priority urban courier with direct signature handoff.",
  },
];

export const PAYMENT_METHODS: [PaymentMethodOption, ...PaymentMethodOption[]] = [
  {
    id: "virtual_account",
    label: "Bank Transfer / Virtual Account",
    subtitle: "BCA · Mandiri · BNI · Permata",
    details: "Instant automated verification via simulated virtual account number.",
  },
  {
    id: "qris",
    label: "QRIS Instant Scan",
    subtitle: "GoPay · OVO · Dana · Mobile Banking",
    details: "Generate a dynamic QRIS code upon order confirmation (simulated).",
  },
  {
    id: "card",
    label: "Credit / Debit Card",
    subtitle: "Visa · Mastercard · JCB",
    details: "Encrypted 3D-Secure card authorization (demonstration mode).",
  },
];

const INITIAL_FORM: CheckoutFormData = {
  email: "",
  firstName: "",
  lastName: "",
  phone: "",
  address: "",
  apartment: "",
  city: "",
  province: "",
  postalCode: "",
  notes: "",
};

const PHONE_REGEX = /^(\+62|62|0)8[0-9]{8,12}$/;
const POSTAL_REGEX = /^\d{5}$/;

export function useCheckoutViewModel() {
  const router = useRouter();
  const { items, subtotal, totalCount, updateQuantity, removeItem, clearCart } = useCartViewModel();
  const idempotencyKey = useRef<string | null>(null);

  const [form, setForm] = useState<CheckoutFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [shippingMethodId, setShippingMethodId] = useState<ShippingMethodId>("standard");
  const [paymentMethodId, setPaymentMethodId] = useState<PaymentMethodId>("virtual_account");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedShipping =
    SHIPPING_METHODS.find((m) => m.id === shippingMethodId) ?? SHIPPING_METHODS[0];
  const selectedPayment =
    PAYMENT_METHODS.find((m) => m.id === paymentMethodId) ?? PAYMENT_METHODS[0];

  const shippingCost = items.length > 0 ? selectedShipping.price : 0;
  const total = subtotal + shippingCost;

  const updateField = <K extends keyof CheckoutFormData>(field: K, value: CheckoutFormData[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const validate = (): boolean => {
    const nextErrors: CheckoutFormErrors = {};

    const cleanEmail = form.email.trim();
    if (!cleanEmail || !cleanEmail.includes("@") || cleanEmail.length < 5) {
      nextErrors.email = "Enter a valid email address for order notifications.";
    }

    if (!form.firstName.trim()) {
      nextErrors.firstName = "First name is required.";
    }

    if (!form.lastName.trim()) {
      nextErrors.lastName = "Last name is required.";
    }

    const cleanPhone = form.phone.trim().replace(/[\s-]/g, "");
    if (!cleanPhone) {
      nextErrors.phone = "Phone number is required for courier coordination.";
    } else if (!PHONE_REGEX.test(cleanPhone)) {
      nextErrors.phone =
        "Enter a valid Indonesian mobile number (e.g. +628123456789 or 08123456789).";
    }

    if (!form.address.trim()) {
      nextErrors.address = "Street address is required.";
    }

    if (!form.city.trim()) {
      nextErrors.city = "City is required.";
    }

    if (!form.province.trim()) {
      nextErrors.province = "Province is required.";
    }

    const cleanPostal = form.postalCode.trim();
    if (!cleanPostal) {
      nextErrors.postalCode = "Postal code is required.";
    } else if (!POSTAL_REGEX.test(cleanPostal)) {
      nextErrors.postalCode = "Postal code must be exactly 5 digits.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || isSubmitting) return;
    if (!validate()) {
      notify.warning(
        "Incomplete Checkout Form",
        "Please review the highlighted fields before continuing."
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const requestId = idempotencyKey.current ?? window.crypto.randomUUID();
    idempotencyKey.current = requestId;

    void (async () => {
      try {
        const cartItems = items.map((item) => {
          const color = item.product.colors.find((candidate) => candidate.id === item.colorId);
          const variantId = item.size
            ? color?.variantIdBySize?.[item.size]
            : color?.variantIdOneSize;
          return variantId ? { variantId, quantity: item.quantity } : null;
        });

        if (cartItems.some((item) => item === null)) {
          throw new Error("One or more bag items are no longer available for checkout.");
        }

        const paymentMethod =
          paymentMethodId === "virtual_account"
            ? "VA"
            : paymentMethodId === "qris"
              ? "QRIS"
              : "CARD";
        const result = await placeOrderAction({
          checkout: {
            recipientName: `${form.firstName.trim()} ${form.lastName.trim()}`.trim(),
            email: form.email.trim(),
            phone: form.phone.trim().replace(/[\s-]/g, ""),
            street: form.address.trim(),
            ...(form.apartment.trim() ? { apartment: form.apartment.trim() } : {}),
            city: form.city.trim(),
            province: form.province.trim(),
            postalCode: form.postalCode.trim(),
            ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
          },
          shippingId: shippingMethodId,
          paymentMethod,
          cartItems: cartItems.filter((item) => item !== null),
          idempotencyKey: requestId,
        });

        if (!result.ok) {
          setSubmitError(result.message);
          notify.error("Checkout Failed", result.message);
          return;
        }

        clearCart();
        idempotencyKey.current = null;
        notify.success("Order Placed", `Order ${result.data.orderNumber} is awaiting payment.`);
        router.push(`/account/orders/${encodeURIComponent(result.data.orderNumber)}`);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unable to submit your order. Please try again.";
        setSubmitError(message);
        notify.error("Checkout Failed", message);
      } finally {
        setIsSubmitting(false);
      }
    })();
  };

  return {
    items,
    subtotal,
    totalCount,
    shippingCost,
    total,
    form,
    errors,
    submitError,
    shippingMethods: SHIPPING_METHODS,
    paymentMethods: PAYMENT_METHODS,
    shippingMethodId,
    paymentMethodId,
    selectedShipping,
    selectedPayment,
    isSubmitting,
    updateField,
    setShippingMethodId,
    setPaymentMethodId,
    updateQuantity,
    removeItem,
    handleSubmitOrder,
  };
}
