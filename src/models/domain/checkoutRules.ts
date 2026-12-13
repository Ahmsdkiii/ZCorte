import { ID_PHONE_REGEX, ID_POSTAL_CODE_REGEX } from "@/lib/validation";
import { SHIPPING_COSTS } from "@/models/domain/orderRules";
import type { CartItem } from "@/models/types/cart";
import type {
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
    price: SHIPPING_COSTS.standard,
    description: "Complimentary tracked regional dispatch for all ZCorté apparel & equipment.",
  },
  {
    id: "express",
    label: "Express Priority Courier",
    eta: "1–2 Business Days",
    price: SHIPPING_COSTS.express,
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

export const INITIAL_CHECKOUT_FORM: CheckoutFormData = {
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

const PAYMENT_METHOD_CODE: Record<PaymentMethodId, "VA" | "QRIS" | "CARD"> = {
  virtual_account: "VA",
  qris: "QRIS",
  card: "CARD",
};

const REQUIRED_FIELDS: ReadonlyArray<[keyof CheckoutFormData, string]> = [
  ["firstName", "First name is required."],
  ["lastName", "Last name is required."],
  ["address", "Street address is required."],
  ["city", "City is required."],
  ["province", "Province is required."],
];

export function validateCheckoutForm(form: CheckoutFormData): CheckoutFormErrors {
  const errors: CheckoutFormErrors = {};

  const cleanEmail = form.email.trim();
  if (!cleanEmail || !cleanEmail.includes("@") || cleanEmail.length < 5) {
    errors.email = "Enter a valid email address for order notifications.";
  }

  for (const [field, message] of REQUIRED_FIELDS) {
    if (!form[field].trim()) errors[field] = message;
  }

  const cleanPhone = form.phone.trim().replace(/[\s-]/g, "");
  if (!cleanPhone) {
    errors.phone = "Phone number is required for courier coordination.";
  } else if (!ID_PHONE_REGEX.test(cleanPhone)) {
    errors.phone = "Enter a valid Indonesian mobile number (e.g. +628123456789 or 08123456789).";
  }

  const cleanPostal = form.postalCode.trim();
  if (!cleanPostal) {
    errors.postalCode = "Postal code is required.";
  } else if (!ID_POSTAL_CODE_REGEX.test(cleanPostal)) {
    errors.postalCode = "Postal code must be exactly 5 digits.";
  }

  return errors;
}

export function buildPlaceOrderPayload(
  form: CheckoutFormData,
  items: readonly CartItem[],
  shippingId: ShippingMethodId,
  paymentMethodId: PaymentMethodId,
  idempotencyKey: string
) {
  const cartItems = items.map((item) => {
    const color = item.product.colors.find((candidate) => candidate.id === item.colorId);
    const variantId = item.size ? color?.variantIdBySize?.[item.size] : color?.variantIdOneSize;
    return variantId ? { variantId, quantity: item.quantity } : null;
  });

  if (cartItems.some((item) => item === null)) {
    throw new Error("One or more bag items are no longer available for checkout.");
  }

  return {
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
    shippingId,
    paymentMethod: PAYMENT_METHOD_CODE[paymentMethodId],
    cartItems: cartItems.filter((item) => item !== null),
    idempotencyKey,
  };
}

