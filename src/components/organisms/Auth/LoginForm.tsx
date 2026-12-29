"use client";

import React from "react";
import Link from "next/link";
import { useAuthViewModel } from "@/hooks/useAuthViewModel";
import type { AuthPortal } from "@/models/domain/authPortalRules";
import { cn } from "@/lib/utils";

interface LoginFormProps {
  portal?: AuthPortal;
}

const PORTAL_LOGIN_CONFIG: Record<
  AuthPortal,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    demoHeading: string;
    demoLabel: string;
    demoRole: "customer" | "owner";
    emailPlaceholder: string;
    submitLabel: string;
    isDark: boolean;
  }
> = {
  customer: {
    eyebrow: "ZCORTÉ / CLIENT ACCESS",
    title: "SIGN IN",
    subtitle: "Access your ZCorté bag, order dispatch history, and client profile.",
    demoHeading: "DEMO ACCOUNT (1-CLICK)",
    demoLabel: "CUSTOMER DEMO",
    demoRole: "customer",
    emailPlaceholder: "client@domain.com",
    submitLabel: "SIGN IN TO ACCOUNT",
    isDark: false,
  },
  admin: {
    eyebrow: "ZCORTÉ / OWNER STUDIO",
    title: "OWNER SIGN IN",
    subtitle: "Authorized access for order dispatch, inventory, settings, and Telegram ops.",
    demoHeading: "OWNER DEMO ACCOUNT (1-CLICK)",
    demoLabel: "OWNER DEMO",
    demoRole: "owner",
    emailPlaceholder: "owner@zcorte.local",
    submitLabel: "ENTER COMMAND CENTER",
    isDark: true,
  },
};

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

  const config = PORTAL_LOGIN_CONFIG[portal];
  const mutedText = config.isDark ? "text-cinematic-muted" : "text-muted";
  const borderClass = config.isDark ? "border-cinematic-border" : "border-line";
  const inputBase = config.isDark
    ? "w-full border border-cinematic-border bg-white/5 px-4 py-3.5 text-xs text-cinematic-text placeholder:text-cinematic-muted/60 transition-colors focus:border-cinematic-text focus:outline-none"
    : "w-full border border-line bg-surface-raised px-4 py-3.5 text-xs text-ink placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none";

  return (
    <div className="w-full">
      <div className={cn("mb-8 border-b pb-6", borderClass)}>
        <span className={cn("eyebrow block", mutedText)}>{config.eyebrow}</span>
        <h1
          className={cn(
            "mt-3 text-[clamp(30px,3.4vw,40px)] font-bold tracking-[-0.035em] uppercase",
            config.isDark ? "text-cinematic-text" : "text-ink"
          )}
        >
          {config.title}
        </h1>
        <p className={cn("mt-2 text-xs", mutedText)}>{config.subtitle}</p>
      </div>

      {/* Demo Credentials Quick Fill Button */}
      <div
        className={cn(
          "mb-6 border border-dashed p-4",
          config.isDark ? "border-cinematic-border bg-white/[0.03]" : "border-line/80 bg-surface"
        )}
      >
        <span className={cn("eyebrow block text-[8px] uppercase", mutedText)}>
          {config.demoHeading}
        </span>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fillDemoAccount(config.demoRole)}
            className={cn(
              "cursor-pointer border px-3 py-1.5 text-[9px] font-semibold tracking-[0.08em] uppercase transition-colors",
              config.isDark
                ? "border-cinematic-border bg-white/5 text-cinematic-text hover:border-cinematic-text"
                : "border-line bg-surface-raised text-ink hover:border-ink"
            )}
          >
            {config.demoLabel}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className={cn(
            "mb-6 border-l-2 px-4 py-3 text-xs font-medium",
            config.isDark
              ? "border-red-400 bg-red-500/15 text-red-200"
              : "border-red-600 bg-red-500/10 text-red-700"
          )}
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label
            htmlFor="login-email"
            className={cn("eyebrow mb-2 block text-[8px] uppercase", mutedText)}
          >
            EMAIL ADDRESS *
          </label>
          <input
            id="login-email"
            type="email"
            value={form.email}
            onChange={(e) => updateField("email", e.target.value)}
            placeholder={config.emailPlaceholder}
            className={cn(inputBase, fieldErrors.email && "border-red-500")}
          />
          {fieldErrors.email && (
            <p className="mt-1.5 text-[11px] text-red-500" role="alert">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className={cn("eyebrow text-[8px] uppercase", mutedText)}
            >
              PASSWORD *
            </label>
            <button
              type="button"
              onClick={toggleShowPassword}
              className={cn(
                "cursor-pointer text-[9px] tracking-[0.06em] transition-colors",
                config.isDark
                  ? "text-cinematic-muted hover:text-cinematic-text"
                  : "text-muted hover:text-ink"
              )}
            >
              {showPassword ? "HIDE" : "SHOW"}
            </button>
          </div>
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            value={form.password}
            onChange={(e) => updateField("password", e.target.value)}
            placeholder="••••••••••••"
            className={cn(inputBase, fieldErrors.password && "border-red-500")}
          />
          {fieldErrors.password && (
            <p className="mt-1.5 text-[11px] text-red-500" role="alert">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={cn(
            "mt-6 flex min-h-[52px] w-full cursor-pointer items-center justify-center px-6 py-4 text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-60",
            config.isDark
              ? "bg-surface text-ink hover:bg-surface-raised"
              : "bg-button text-button-text hover:bg-button-hover"
          )}
        >
          {isSubmitting ? "AUTHENTICATING..." : config.submitLabel}
        </button>
      </form>

      <div className={cn("mt-8 border-t pt-6 text-center text-xs", borderClass, mutedText)}>
        {portal === "customer" ? (
          <>
            <span>Don&apos;t have an account yet? </span>
            <Link
              href={`/register${callbackUrl !== "/" ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`}
              className="font-medium text-ink underline underline-offset-4 transition-colors hover:text-muted"
            >
              CREATE ACCOUNT
            </Link>
          </>
        ) : (
          <>
            <span>Customer storefront account? </span>
            <Link
              href="/login"
              className="font-medium text-cinematic-text underline underline-offset-4 transition-colors hover:text-cinematic-muted"
            >
              SIGN IN ON STOREFRONT
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
