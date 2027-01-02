"use client";

import React from "react";
import Link from "next/link";
import { AuthFormField } from "@/components/molecules/AuthFormField";
import { useAuthViewModel } from "@/hooks/useAuthViewModel";

export function RegisterForm() {
  const {
    form,
    showPassword,
    isSubmitting,
    errorMessage,
    fieldErrors,
    callbackUrl,
    updateField,
    toggleShowPassword,
    handleSubmit,
  } = useAuthViewModel("register");

  const passwordInputType = showPassword ? "text" : "password";
  const loginQuery = callbackUrl !== "/" ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : "";

  return (
    <div className="w-full">
      <div className="mb-8 border-b border-line pb-6">
        <span className="eyebrow block text-muted">ZCORTÉ / MEMBERSHIP</span>
        <h1 className="mt-3 text-[clamp(30px,3.4vw,40px)] font-bold tracking-[-0.035em] text-ink uppercase">
          CREATE ACCOUNT
        </h1>
        <p className="mt-2 text-xs text-muted">
          Register to order technical pieces, track dispatch, and save preferences.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 border-l-2 border-red-600 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-700"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <AuthFormField
          id="reg-name"
          label="FULL NAME *"
          value={form.name}
          placeholder="Your full name"
          error={fieldErrors.name}
          onChange={(val) => updateField("name", val)}
        />
        <AuthFormField
          id="reg-email"
          label="EMAIL ADDRESS *"
          type="email"
          value={form.email}
          placeholder="client@domain.com"
          error={fieldErrors.email}
          onChange={(val) => updateField("email", val)}
        />
        <AuthFormField
          id="reg-phone"
          label="PHONE NUMBER *"
          type="tel"
          value={form.phone}
          placeholder="+62 812 3456 7890"
          error={fieldErrors.phone}
          onChange={(val) => updateField("phone", val)}
        />
        <AuthFormField
          id="reg-password"
          label="PASSWORD (MIN. 10 CHARACTERS) *"
          type={passwordInputType}
          value={form.password}
          placeholder="At least 10 characters"
          error={fieldErrors.password}
          onChange={(val) => updateField("password", val)}
          action={{ label: showPassword ? "HIDE" : "SHOW", onClick: toggleShowPassword }}
        />
        <AuthFormField
          id="reg-confirmPassword"
          label="CONFIRM PASSWORD *"
          type={passwordInputType}
          value={form.confirmPassword}
          placeholder="Re-enter password"
          error={fieldErrors.confirmPassword}
          onChange={(val) => updateField("confirmPassword", val)}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-6 flex min-h-[52px] w-full cursor-pointer items-center justify-center bg-button px-6 py-4 text-[11px] font-semibold tracking-[0.08em] text-button-text uppercase transition-colors hover:bg-button-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "REGISTERING ACCOUNT..." : "CREATE ACCOUNT"}
        </button>
      </form>

      <div className="mt-8 border-t border-line pt-6 text-center text-xs text-muted">
        <span>Already have an account? </span>
        <Link
          href={`/login${loginQuery}`}
          className="font-medium text-ink underline underline-offset-4 transition-colors hover:text-muted"
        >
          SIGN IN
        </Link>
      </div>
    </div>
  );
}
