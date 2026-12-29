"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { placeOrderAction } from "@/actions/order.actions";
import { useCartViewModel } from "./useCartViewModel";
import { notify } from "@/lib/notify";
import {
  buildPlaceOrderPayload,
  INITIAL_CHECKOUT_FORM,
  PAYMENT_METHODS,
  validateCheckoutForm,
} from "@/models/domain/checkoutRules";
import type {
  CheckoutFormData,
  CheckoutFormErrors,
  PaymentMethodId,
  ShippingMethodId,
  ShippingMethodOptions,
} from "@/models/types/checkout";

export { PAYMENT_METHODS };

export function useCheckoutViewModel(shippingMethods: ShippingMethodOptions) {
  const router = useRouter();
  const { items, subtotal, totalCount, updateQuantity, removeItem, clearCart } = useCartViewModel();
  const idempotencyKey = useRef<string | null>(null);

  const [form, setForm] = useState<CheckoutFormData>(INITIAL_CHECKOUT_FORM);
  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [shippingMethodId, setShippingMethodId] = useState<ShippingMethodId>("standard");
  const [paymentMethodId, setPaymentMethodId] = useState<PaymentMethodId>("virtual_account");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedShipping =
    shippingMethods.find((m) => m.id === shippingMethodId) ?? shippingMethods[0];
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

  const submitOrder = async (requestId: string) => {
    try {
      const payload = buildPlaceOrderPayload(
        form,
        items,
        shippingMethodId,
        paymentMethodId,
        requestId
      );
      const result = await placeOrderAction(payload);

      if (!result.ok) {
        if (result.code === "UNAUTHENTICATED") {
          notify.info("Sign In Required", "Please sign in to complete your ZCorté order.");
          router.push("/login?callbackUrl=/checkout");
          return;
        }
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
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || isSubmitting) return;

    const nextErrors = validateCheckoutForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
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
    void submitOrder(requestId);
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
    shippingMethods,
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
