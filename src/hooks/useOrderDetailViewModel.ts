"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelMyOrderAction } from "@/actions/order.actions";
import { retryPaymentAction, simulatePaymentAction } from "@/actions/order-mutation.actions";
import { notify } from "@/lib/notify";

export function useOrderDetailViewModel(orderNumber: string) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("Changed my mind");
  const [customReason, setCustomReason] = useState("");
  const [copiedAwb, setCopiedAwb] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCancelOrder = async () => {
    const confirmed = await notify.confirm({
      title: `Cancel Order ${orderNumber}?`,
      text: "Stock will be returned to inventory and this order cannot be reopened.",
      confirmText: "YES, CANCEL ORDER",
      cancelText: "KEEP ORDER",
      destructive: true,
    });
    if (!confirmed) return;

    setMessage(null);
    setError(null);

    const finalReason =
      cancelReason === "Other" ? customReason.trim() || "Cancelled by customer" : cancelReason;

    startTransition(async () => {
      const result = await cancelMyOrderAction({
        orderNumber,
        reason: finalReason,
      });

      if (result.ok) {
        const msg = "Order cancelled successfully.";
        setMessage(msg);
        notify.success("Order Cancelled", msg);
        setIsCancelOpen(false);
        router.refresh();
      } else {
        const msg = result.message || "Failed to cancel order.";
        setError(msg);
        notify.error("Cancellation Failed", msg);
      }
    });
  };

  const handleSimulatePayment = (outcome: "success" | "failure") => {
    setMessage(null);
    setError(null);

    startTransition(async () => {
      const result = await simulatePaymentAction({ orderNumber, outcome });
      if (result.ok) {
        const isPaid = result.data.paymentStatus === "PAID";
        const msg = isPaid
          ? "Payment verified. Your order is now being prepared."
          : "Payment simulation failed. You can try again with a new payment.";
        setMessage(msg);
        if (isPaid) {
          notify.success("Payment Verified", msg);
          setIsCancelOpen(false);
        } else {
          notify.info("Payment Not Completed", msg);
        }
        router.refresh();
      } else {
        const msg = result.message || "Failed to simulate payment.";
        setError(msg);
        notify.error("Payment Error", msg);
      }
    });
  };

  const handleRetryPayment = () => {
    setMessage(null);
    setError(null);

    startTransition(async () => {
      const result = await retryPaymentAction({ orderNumber });
      if (result.ok) {
        const msg = "A new payment is ready. Choose an outcome to continue.";
        setMessage(msg);
        notify.success("Payment Ready", msg);
        router.refresh();
      } else {
        const msg = result.message || "Failed to retry payment.";
        setError(msg);
        notify.error("Payment Retry Failed", msg);
      }
    });
  };

  const handleCopyTracking = async (trackingNumber: string) => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedAwb(true);
      notify.info("Tracking Copied", `AWB ${trackingNumber} copied to clipboard.`);
      window.setTimeout(() => setCopiedAwb(false), 2000);
    } catch {
      const msg = "Could not copy tracking number to clipboard.";
      setError(msg);
      notify.error("Clipboard Error", msg);
    }
  };

  const handlePrintInvoice = () => {
    window.print();
  };

  return {
    isPending,
    isCancelOpen,
    setIsCancelOpen,
    cancelReason,
    setCancelReason,
    customReason,
    setCustomReason,
    copiedAwb,
    message,
    error,
    handleCancelOrder,
    handleSimulatePayment,
    handleRetryPayment,
    handleCopyTracking,
    handlePrintInvoice,
  };
}
