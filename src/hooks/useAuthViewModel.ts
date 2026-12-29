"use client";

import { useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { loginAction, registerAction } from "@/actions/auth.actions";
import { type AuthPortal, sanitizeAuthCallbackUrl } from "@/models/domain/authPortalRules";
import { notify } from "@/lib/notify";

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

export function useAuthViewModel(mode: "login" | "register", portal: AuthPortal = "customer") {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = sanitizeAuthCallbackUrl(searchParams.get("callbackUrl"), portal);

  const [form, setForm] = useState<AuthFormState>({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const updateField = useCallback((field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: "" }));
    setErrorMessage(null);
  }, []);

  const toggleShowPassword = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  const fillDemoAccount = useCallback((role: "owner" | "customer") => {
    if (role === "customer") {
      setForm((prev) => ({
        ...prev,
        email: "customer@zcorte.local",
        password: "CustomerDemoPassword123!",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        email: "owner@zcorte.local",
        password: "OwnerDemoPassword123!",
      }));
    }
    setFieldErrors({});
    setErrorMessage(null);
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setIsSubmitting(true);
      setErrorMessage(null);
      setFieldErrors({});

      try {
        const outcome = await submitAuthRequest(mode, portal, form, callbackUrl);
        if (!outcome.ok) {
          setErrorMessage(outcome.message);
          notify.error(outcome.title, outcome.message);
          if (outcome.fieldErrors) setFieldErrors(outcome.fieldErrors);
          return;
        }
        notify.success(outcome.title, outcome.message);
        router.push(outcome.destination);
        router.refresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
        setErrorMessage(msg);
        notify.error("Unexpected Error", msg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [mode, portal, form, callbackUrl, router]
  );

  return {
    form,
    showPassword,
    isSubmitting,
    errorMessage,
    fieldErrors,
    callbackUrl,
    updateField,
    toggleShowPassword,
    fillDemoAccount,
    handleSubmit,
  };
}
