"use client";

import { cn } from "@/lib/utils";

interface AuthTextFieldProps {
  id: string;
  label: string;
  type?: "text" | "email" | "tel" | "password";
  value: string;
  placeholder: string;
  error?: string;
  isDark?: boolean;
  onChange: (value: string) => void;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function AuthFormField({
  id,
  label,
  type = "text",
  value,
  placeholder,
  error,
  isDark = false,
  onChange,
  action,
}: AuthTextFieldProps) {
  const labelClass = isDark ? "text-cinematic-muted" : "text-muted";
  const inputBase = isDark
    ? "w-full border border-cinematic-border bg-white/5 px-4 py-3.5 text-xs text-cinematic-text placeholder:text-cinematic-muted/60 transition-colors focus:border-cinematic-text focus:outline-none"
    : "w-full border border-line bg-surface-raised px-4 py-3.5 text-xs text-ink placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none";
  const errorColor = isDark ? "text-red-500" : "text-red-600";
  const errorBorder = isDark ? "border-red-500" : "border-red-600";

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={id} className={cn("eyebrow text-[8px] uppercase", labelClass)}>
          {label}
        </label>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className={cn(
              "cursor-pointer text-[9px] tracking-[0.06em] transition-colors",
              isDark
                ? "text-cinematic-muted hover:text-cinematic-text"
                : "text-muted hover:text-ink"
            )}
          >
            {action.label}
          </button>
        )}
      </div>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputBase, error && errorBorder)}
      />
      {error && (
        <p className={cn("mt-1.5 text-[11px]", errorColor)} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

