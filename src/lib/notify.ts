"use client";

import Swal, { type SweetAlertIcon, type SweetAlertOptions } from "sweetalert2";

export type NotifyVariant = "success" | "error" | "warning" | "info";

export interface ConfirmOptions {
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

const TOAST_DURATION_MS: Record<NotifyVariant, number> = {
  success: 3200,
  info: 3200,
  warning: 4000,
  error: 4500,
};

const ICON_COLORS: Record<NotifyVariant, string> = {
  success: "#166534",
  error: "#991b1b",
  warning: "#854d0e",
  info: "#272b2c",
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function fireToast(variant: NotifyVariant, title: string, text?: string): void {
  if (typeof window === "undefined") return;

  const reducedMotion = prefersReducedMotion();
  const options: SweetAlertOptions = {
    toast: true,
    position: "top-end",
    icon: variant as SweetAlertIcon,
    iconColor: ICON_COLORS[variant],
    title,
    text,
    showConfirmButton: false,
    showCloseButton: true,
    timer: TOAST_DURATION_MS[variant],
    timerProgressBar: true,
    buttonsStyling: false,
    customClass: {
      popup: `zcorte-swal-toast zcorte-swal-toast-${variant}`,
      title: "zcorte-swal-title",
      htmlContainer: "zcorte-swal-html",
      timerProgressBar: "zcorte-swal-progress",
      closeButton: "zcorte-swal-close",
    },
    ...(reducedMotion ? { showClass: { popup: "" }, hideClass: { popup: "" } } : {}),
    didOpen: (toast) => {
      toast.onmouseenter = Swal.stopTimer;
      toast.onmouseleave = Swal.resumeTimer;
    },
  };

  void Swal.fire(options);
}

async function confirmDialog({
  title,
  text,
  confirmText = "CONFIRM",
  cancelText = "CANCEL",
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const reducedMotion = prefersReducedMotion();
  const result = await Swal.fire({
    title,
    text,
    icon: destructive ? "warning" : "question",
    iconColor: destructive ? ICON_COLORS.error : ICON_COLORS.info,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    reverseButtons: true,
    focusCancel: destructive,
    buttonsStyling: false,
    customClass: {
      container: "zcorte-swal-backdrop",
      popup: "zcorte-swal-popup",
      title: "zcorte-swal-title",
      htmlContainer: "zcorte-swal-html",
      actions: "zcorte-swal-actions",
      confirmButton: destructive
        ? "zcorte-swal-btn-confirm zcorte-swal-btn-destructive"
        : "zcorte-swal-btn-confirm",
      cancelButton: "zcorte-swal-btn-cancel",
    },
    ...(reducedMotion ? { showClass: { popup: "" }, hideClass: { popup: "" } } : {}),
  });

  return result.isConfirmed;
}

export const notify = {
  success: (title: string, text?: string) => fireToast("success", title, text),
  error: (title: string, text?: string) => fireToast("error", title, text),
  warning: (title: string, text?: string) => fireToast("warning", title, text),
  info: (title: string, text?: string) => fireToast("info", title, text),
  confirm: confirmDialog,
};
