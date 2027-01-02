"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { placeOrderAction } from "@/actions/order.actions";
import { useCartViewModel } from "./useCartViewModel";
import { notify } from "@/lib/notify";
import { formatIDR } from "@/lib/utils";
import {
  applySavedAddressToForm,
  buildInitialCheckoutForm,
  buildPlaceOrderPayload,
  formatDeliveryConfirmationText,
  PAYMENT_METHODS,
  validateCheckoutForm,
} from "@/models/domain/checkoutRules";
import type {
  CheckoutFormData,
  CheckoutFormErrors,
  CheckoutPrefillDTO,
  PaymentMethodId,
  ShippingMethodId,
  ShippingMethodOptions,
} from "@/models/types/checkout";

export { PAYMENT_METHODS };

export function useCheckoutViewModel(
  shippingMethods: ShippingMethodOptions,
  prefill?: CheckoutPrefillDTO
) {
  const router = useRouter();
  const { items, subtotal, totalCount, updateQuantity, removeItem, clearCart } = useCartViewModel();
  const idempotencyKey = useRef<string | null>(null);
  const isConfirmingRef = useRef(false);
  const savedAddresses = prefill?.addresses ?? [];
  const defaultAddressId =
    savedAddresses.find((a) => a.isDefault)?.id ?? savedAddresses[0]?.id ?? null;

  const [state, setState] = useState(() => ({
    form: buildInitialCheckoutForm(prefill),
    selectedAddressId: defaultAddressId,
    errors: {} as CheckoutFormErrors,
    submitError: null as string | null,
    shippingMethodId: "standard" as ShippingMethodId,
    paymentMethodId: "virtual_account" as PaymentMethodId,
    isSubmitting: false,
  }));

  const selectedShipping =
    shippingMethods.find((m) => m.id === state.shippingMethodId) ?? shippingMethods[0];
  const selectedPayment =
    PAYMENT_METHODS.find((m) => m.id === state.paymentMethodId) ?? PAYMENT_METHODS[0];
  const shippingCost = items.length > 0 ? selectedShipping.price : 0;
  const total = subtotal + shippingCost;

  const resetIdempotency = () => {
    idempotencyKey.current = null;
  };

  const updateField = <K extends keyof CheckoutFormData>(field: K, value: CheckoutFormData[K]) => {
    resetIdempotency();
    setState((prev) => ({
      ...prev,
      selectedAddressId: null,
      form: { ...prev.form, [field]: value },
      errors: prev.errors[field] ? { ...prev.errors, [field]: undefined } : prev.errors,
    }));
  };

  const selectSavedAddress = (addressId: string) => {
    const chosen = savedAddresses.find((a) => a.id === addressId);
    if (!chosen) return;
    resetIdempotency();
    setState((prev) => ({
      ...prev,
      selectedAddressId: chosen.id,
      form: applySavedAddressToForm(prev.form, chosen),
      errors: {},
    }));
  };

  const submitOrder = async (requestId: string) => {
    try {
      const payload = buildPlaceOrderPayload(
        state.form,
        items,
        state.shippingMethodId,
        state.paymentMethodId,
        requestId
      );
      const result = await placeOrderAction(payload);

      if (!result.ok) {
        resetIdempotency();
        if (result.code === "UNAUTHENTICATED") {
          notify.info("Sign In Required", "Please sign in to complete your ZCorté order.");
          router.push("/login?callbackUrl=/checkout");
          return;
        }
        setState((prev) => ({ ...prev, submitError: result.message }));
        notify.error("Checkout Failed", result.message);
        return;
      }

      clearCart();
      resetIdempotency();
      notify.success("Order Placed", `Order ${result.data.orderNumber} is awaiting payment.`);
      router.push(`/account/orders/${encodeURIComponent(result.data.orderNumber)}`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to submit your order. Please try again.";
      setState((prev) => ({ ...prev, submitError: message }));
      notify.error("Checkout Failed", message);
    } finally {
      setState((prev) => ({ ...prev, isSubmitting: false }));
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || state.isSubmitting || isConfirmingRef.current) return;

    const nextErrors = validateCheckoutForm(state.form);
    setState((prev) => ({ ...prev, errors: nextErrors }));
    if (Object.keys(nextErrors).length > 0) {
      notify.warning(
        "Incomplete Checkout Form",
        "Please review the highlighted fields before continuing."
      );
      return;
    }

    isConfirmingRef.current = true;
    let confirmed = false;
    try {
      confirmed = await notify.confirm({
        title: "Review Delivery Coordinates",
        text: formatDeliveryConfirmationText(state.form, selectedShipping.label, formatIDR(total)),
        confirmText: "CONFIRM & PLACE ORDER",
        cancelText: "EDIT ADDRESS",
      });
    } finally {
      isConfirmingRef.current = false;
    }
    if (!confirmed) return;

    setState((prev) => ({ ...prev, isSubmitting: true, submitError: null }));
    const requestId = idempotencyKey.current ?? window.crypto.randomUUID();
    idempotencyKey.current = requestId;
    await submitOrder(requestId);
  };

  const handleUpdateQuantity = (itemId: string, quantity: number) => {
    resetIdempotency();
    updateQuantity(itemId, quantity);
  };

  const handleRemoveItem = (itemId: string) => {
    resetIdempotency();
    removeItem(itemId);
  };

  return {
    items,
    subtotal,
    totalCount,
    shippingCost,
    total,
    form: state.form,
    savedAddresses,
    selectedAddressId: state.selectedAddressId,
    errors: state.errors,
    submitError: state.submitError,
    shippingMethods,
    paymentMethods: PAYMENT_METHODS,
    shippingMethodId: state.shippingMethodId,
    paymentMethodId: state.paymentMethodId,
    selectedShipping,
    selectedPayment,
    isSubmitting: state.isSubmitting,
    updateField,
    selectSavedAddress,
    setShippingMethodId: (shippingMethodId: ShippingMethodId) => {
      resetIdempotency();
      setState((prev) => ({ ...prev, shippingMethodId }));
    },
    setPaymentMethodId: (paymentMethodId: PaymentMethodId) => {
      resetIdempotency();
      setState((prev) => ({ ...prev, paymentMethodId }));
    },
    updateQuantity: handleUpdateQuantity,
    removeItem: handleRemoveItem,
    handleSubmitOrder,
  };
}
