"use client";

import { cn } from "@/lib/utils";

interface CheckoutTextFieldProps {
  id: string;
  label: string;
  type?: "text" | "email" | "tel";
  value: string;
  placeholder: string;
  error?: string;
  className?: string;
  onChange: (value: string) => void;
}

const INPUT_BASE =
  "w-full border border-line bg-surface-raised px-4 py-3.5 text-xs text-ink placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none";

export function CheckoutTextField({
  id,
  label,
  type = "text",
  value,
  placeholder,
  error,
  className,
  onChange,
}: CheckoutTextFieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="eyebrow mb-2 block text-[8px] text-muted">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(INPUT_BASE, error && "border-red-600")}
      />
      {error && (
        <p className="mt-1.5 text-[11px] text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

