"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { loginAction, registerAction } from "@/actions/auth.actions";
import { mergeGuestCart } from "@/actions/cart.actions";
import { type AuthPortal, sanitizeAuthCallbackUrl } from "@/models/domain/authPortalRules";
import { extractGuestCartMergeItems } from "@/models/domain/cartSyncRules";
import { notify } from "@/lib/notify";

const GUEST_CART_STORAGE_KEY = "zcorte_cart_v1";

async function syncGuestBagToServer(): Promise<number> {
  try {
    const saved = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!saved) return 0;
    const parsed: unknown = JSON.parse(saved);
    const items = extractGuestCartMergeItems(parsed);
    if (items.length === 0) return 0;

    const merged = await mergeGuestCart({ items });
    return merged.ok ? merged.data.skipped.length : 0;
  } catch {
    return 0;
  }
}

interface AuthFormState {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

async function submitAuthRequest(
  mode: "login" | "register",
  portal: AuthPortal,
  form: AuthFormState,
  callbackUrl: string
) {
  if (mode === "login") {
    const res = await loginAction({ email: form.email, password: form.password, portal });
    if (!res.success) {
      return {
        ok: false as const,
        title: "Sign In Failed",
        message: res.message ?? "Authentication failed.",
        fieldErrors: res.fieldErrors,
      };
    }
    const destination = sanitizeAuthCallbackUrl(callbackUrl, portal);
    return {
      ok: true as const,
      title: portal === "admin" ? "Owner Studio Active" : "Welcome Back",
      message:
        portal === "admin"
          ? "Signed in to ZCorté Command Center."
          : "You are now signed in to ZCorté.",
      destination,
    };
  }

  const res = await registerAction({
    name: form.name,
    email: form.email,
    phone: form.phone,
    password: form.password,
    confirmPassword: form.confirmPassword,
  });
  if (!res.success) {
    return {
      ok: false as const,
      title: "Registration Failed",
      message: res.message ?? "Registration failed.",
      fieldErrors: res.fieldErrors,
    };
  }
  return {
    ok: true as const,
    title: "Account Created",
    message: "Welcome to ZCorté.",
    destination: callbackUrl,
  };
}

interface AuthViewState {
  form: AuthFormState;
  showPassword: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  fieldErrors: Record<string, string>;
}

const INITIAL_AUTH_VIEW_STATE: AuthViewState = {
  form: {
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  },
  showPassword: false,
  isSubmitting: false,
  errorMessage: null,
  fieldErrors: {},
};

export function useAuthViewModel(mode: "login" | "register", portal: AuthPortal = "customer") {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = sanitizeAuthCallbackUrl(searchParams.get("callbackUrl"), portal);

  const [state, setState] = useState<AuthViewState>(INITIAL_AUTH_VIEW_STATE);

  function updateField(field: string, value: string) {
    setState((prev) => ({
      ...prev,
      form: { ...prev.form, [field]: value },
      fieldErrors: { ...prev.fieldErrors, [field]: "" },
      errorMessage: null,
    }));
  }

  function toggleShowPassword() {
    setState((prev) => ({ ...prev, showPassword: !prev.showPassword }));
  }

  function fillDemoAccount(role: "owner" | "customer") {
    const credentials =
      role === "customer"
        ? { email: "customer@zcorte.local", password: "CustomerDemoPassword123!" }
        : { email: "owner@zcorte.local", password: "OwnerDemoPassword123!" };

    setState((prev) => ({
      ...prev,
      form: { ...prev.form, ...credentials },
      fieldErrors: {},
      errorMessage: null,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState((prev) => ({ ...prev, isSubmitting: true, errorMessage: null, fieldErrors: {} }));

    try {
      const outcome = await submitAuthRequest(mode, portal, state.form, callbackUrl);
      if (!outcome.ok) {
        setState((prev) => ({
          ...prev,
          errorMessage: outcome.message,
          fieldErrors: outcome.fieldErrors ?? {},
        }));
        notify.error(outcome.title, outcome.message);
        return;
      }
      if (mode === "register" || portal === "customer") {
        const skippedCount = await syncGuestBagToServer();
        if (skippedCount > 0) {
          notify.info(
            "Bag Synchronized",
            `${skippedCount} bag item(s) could not be merged because stock or availability changed.`
          );
        }
      }
      notify.success(outcome.title, outcome.message);
      router.push(outcome.destination);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setState((prev) => ({ ...prev, errorMessage: msg }));
      notify.error("Unexpected Error", msg);
    } finally {
      setState((prev) => ({ ...prev, isSubmitting: false }));
    }
  }

  return {
    form: state.form,
    showPassword: state.showPassword,
    isSubmitting: state.isSubmitting,
    errorMessage: state.errorMessage,
    fieldErrors: state.fieldErrors,
    callbackUrl,
    updateField,
    toggleShowPassword,
    fillDemoAccount,
    handleSubmit,
  };
}
