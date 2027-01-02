"use client";

import React from "react";
import Link from "next/link";
import { AuthFormField } from "@/components/molecules/AuthFormField";
import { useAuthViewModel } from "@/hooks/useAuthViewModel";
import type { AuthPortal } from "@/models/domain/authPortalRules";
import { cn } from "@/lib/utils";

interface LoginFormProps {
  portal?: AuthPortal;
}

const PORTAL_LOGIN_CONFIG = {
  customer: {
    eyebrow: "ZCORTÉ / CLIENT ACCESS",
    title: "SIGN IN",
    subtitle: "Access your ZCorté bag, order dispatch history, and client profile.",
    demoHeading: "DEMO ACCOUNT (1-CLICK)",
    demoLabel: "CUSTOMER DEMO",
    demoRole: "customer" as const,
    emailPlaceholder: "client@domain.com",
    submitLabel: "SIGN IN TO ACCOUNT",
    isDark: false,
    mutedClass: "text-muted",
    titleClass: "text-ink",
    borderClass: "border-line",
    demoBoxClass: "border-line/80 bg-surface",
    demoBtnClass: "border-line bg-surface-raised text-ink hover:border-ink",
    errorClass: "border-red-600 bg-red-500/10 text-red-700",
    submitClass: "bg-button text-button-text hover:bg-button-hover",
  },
  admin: {
    eyebrow: "ZCORTÉ / OWNER STUDIO",
    title: "OWNER SIGN IN",
    subtitle: "Authorized access for order dispatch, inventory, settings, and Telegram ops.",
    demoHeading: "OWNER DEMO ACCOUNT (1-CLICK)",
    demoLabel: "OWNER DEMO",
    demoRole: "owner" as const,
    emailPlaceholder: "owner@zcorte.local",
    submitLabel: "ENTER COMMAND CENTER",
    isDark: true,
    mutedClass: "text-cinematic-muted",
    titleClass: "text-cinematic-text",
    borderClass: "border-cinematic-border",
    demoBoxClass: "border-cinematic-border bg-white/[0.03]",
    demoBtnClass:
      "border-cinematic-border bg-white/5 text-cinematic-text hover:border-cinematic-text",
    errorClass: "border-red-400 bg-red-500/15 text-red-200",
    submitClass: "bg-surface text-ink hover:bg-surface-raised",
  },
};

function LoginFooterLink({ portal, callbackUrl }: { portal: AuthPortal; callbackUrl: string }) {
  if (portal === "customer") {
    const query = callbackUrl !== "/" ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : "";
    return (
      <>
        <span>Don&apos;t have an account yet? </span>
        <Link
          href={`/register${query}`}
          className="font-medium text-ink underline underline-offset-4 transition-colors hover:text-muted"
        >
          CREATE ACCOUNT
        </Link>
      </>
    );
  }
  return (
    <>
      <span>Customer storefront account? </span>
      <Link
        href="/login"
        className="font-medium text-cinematic-text underline underline-offset-4 transition-colors hover:text-cinematic-muted"
      >
        SIGN IN ON STOREFRONT
      </Link>
    </>
  );
}

export function LoginForm({ portal = "customer" }: LoginFormProps) {
  const {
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
  } = useAuthViewModel("login", portal);

  const cfg = PORTAL_LOGIN_CONFIG[portal];

  return (
    <div className="w-full">
      <div className={cn("mb-8 border-b pb-6", cfg.borderClass)}>
        <span className={cn("eyebrow block", cfg.mutedClass)}>{cfg.eyebrow}</span>
        <h1
          className={cn(
            "mt-3 text-[clamp(30px,3.4vw,40px)] font-bold tracking-[-0.035em] uppercase",
            cfg.titleClass
          )}
        >
          {cfg.title}
        </h1>
        <p className={cn("mt-2 text-xs", cfg.mutedClass)}>{cfg.subtitle}</p>
      </div>

      <div className={cn("mb-6 border border-dashed p-4", cfg.demoBoxClass)}>
        <span className={cn("eyebrow block text-[8px] uppercase", cfg.mutedClass)}>
          {cfg.demoHeading}
        </span>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fillDemoAccount(cfg.demoRole)}
            className={cn(
              "cursor-pointer border px-3 py-1.5 text-[9px] font-semibold tracking-[0.08em] uppercase transition-colors",
              cfg.demoBtnClass
            )}
          >
            {cfg.demoLabel}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className={cn("mb-6 border-l-2 px-4 py-3 text-xs font-medium", cfg.errorClass)}
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <AuthFormField
          id="login-email"
          label="EMAIL ADDRESS *"
          type="email"
          value={form.email}
          placeholder={cfg.emailPlaceholder}
          error={fieldErrors.email}
          isDark={cfg.isDark}
          onChange={(val) => updateField("email", val)}
        />
        <AuthFormField
          id="login-password"
          label="PASSWORD *"
          type={showPassword ? "text" : "password"}
          value={form.password}
          placeholder="••••••••••••"
          error={fieldErrors.password}
          isDark={cfg.isDark}
          onChange={(val) => updateField("password", val)}
          action={{ label: showPassword ? "HIDE" : "SHOW", onClick: toggleShowPassword }}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={cn(
            "mt-6 flex min-h-[52px] w-full cursor-pointer items-center justify-center px-6 py-4 text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-60",
            cfg.submitClass
          )}
        >
          {isSubmitting ? "AUTHENTICATING..." : cfg.submitLabel}
        </button>
      </form>

      <div
        className={cn("mt-8 border-t pt-6 text-center text-xs", cfg.borderClass, cfg.mutedClass)}
      >
        <LoginFooterLink portal={portal} callbackUrl={callbackUrl} />
      </div>
    </div>
  );
}
