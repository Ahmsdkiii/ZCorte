import React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  ref?: React.Ref<HTMLButtonElement>;
}

const BASE_STYLES =
  "inline-flex cursor-pointer items-center justify-center font-medium tracking-[0.08em] uppercase transition-colors disabled:pointer-events-none disabled:opacity-50";

const VARIANT_STYLES: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary: "bg-button text-button-text hover:bg-button-hover",
  secondary: "border border-line bg-surface-raised text-ink hover:bg-surface-secondary",
  outline: "border border-control text-ink hover:bg-ink hover:text-surface",
  ghost: "text-ink hover:text-muted",
};

const SIZE_STYLES: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-11 gap-1.5 px-3 text-xs",
  md: "h-11 gap-2 px-5 text-xs",
  lg: "h-14 gap-2.5 px-8 text-sm",
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ref,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(BASE_STYLES, VARIANT_STYLES[variant], SIZE_STYLES[size], className)}
      {...props}
    >
      {children}
    </button>
  );
}
