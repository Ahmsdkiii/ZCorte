"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  AdminDashboardDataDTO,
  AdminOrderStatus,
  AdminProductStatus,
} from "@/models/types/admin";
import { adminUpdateProductStatusAction } from "@/actions/admin.actions";
import {
  adminArchiveProductAction,
  adminCreateProductAction,
} from "@/actions/admin-product.actions";
import type { AdminProductInput } from "@/validators/admin-product.schema";
import { useAdminOrdersState, type AdminOrderFilter } from "@/hooks/useAdminOrdersState";
import { notify } from "@/lib/notify";

export type AdminTab = "overview" | "orders" | "products";
export type { AdminOrderFilter };

export interface OrderStatusMetric {
  status: AdminOrderStatus;
  label: string;
  count: number;
  percentage: number;
}

const PIPELINE_STATUSES: ReadonlyArray<{ status: AdminOrderStatus; label: string }> = [
  { status: "PENDING_PAYMENT", label: "Pending Payment" },
  { status: "PAID", label: "Paid" },
  { status: "PROCESSING", label: "Processing" },
  { status: "SHIPPED", label: "Shipped" },
  { status: "COMPLETED", label: "Completed" },
];

export function useAdminViewModel(initialData: AdminDashboardDataDTO) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [ui, setUi] = useState({
    activeTab: "overview" as AdminTab,
    isSidebarOpen: false,
    isProductModalOpen: false,
    productQuery: "",
    message: null as string | null,
    error: null as string | null,
  });

  const setSuccessMessage = useCallback(
    (message: string) => setUi((prev) => ({ ...prev, message, error: null })),
    []
  );
  const setErrorMessage = useCallback(
    (error: string) => setUi((prev) => ({ ...prev, error, message: null })),
    []
  );
  const refreshDashboard = useCallback(() => router.refresh(), [router]);

  const orderState = useAdminOrdersState({
    initialOrders: initialData.orders,
    isOrdersTabActive: ui.activeTab === "orders",
    startTransition,
    onSuccess: setSuccessMessage,
    onError: setErrorMessage,
    onRefresh: refreshDashboard,
  });

  const handleUpdateProductStatus = async (productId: string, newStatus: AdminProductStatus) => {
    setUi((prev) => ({ ...prev, message: null, error: null }));
    startTransition(async () => {
      if (newStatus === "ARCHIVED") {
        const archived = await adminArchiveProductAction({ id: productId });
        if (archived.ok) {
          const msg = "Product archived successfully.";
          setSuccessMessage(msg);
          notify.success("Catalog Updated", msg);
          router.refresh();
          return;
        }
        setErrorMessage(archived.message);
        notify.error("Archive Failed", archived.message);
        return;
      }
      const result = await adminUpdateProductStatusAction({ productId, status: newStatus });
      if (result.success) {
        const msg = result.message || "Product status updated.";
        setSuccessMessage(msg);
        notify.success("Catalog Updated", msg);
        router.refresh();
        return;
      }
      const msg = result.error || "Failed to update product.";
      setErrorMessage(msg);
      notify.error("Update Failed", msg);
    });
  };

  const handleCreateProduct = async (formData: AdminProductInput) => {
    setUi((prev) => ({ ...prev, message: null, error: null }));
    startTransition(async () => {
      const result = await adminCreateProductAction(formData);
      if (result.ok) {
        const msg = "Product created successfully.";
        setUi((prev) => ({ ...prev, message: msg, error: null, isProductModalOpen: false }));
        notify.success("Product Created", msg);
        router.refresh();
        return;
      }
      const firstFieldError = result.fieldErrors
        ? Object.values(result.fieldErrors).flat()[0]
        : undefined;
      const msg = firstFieldError || result.message || "Failed to create product.";
      setErrorMessage(msg);
      notify.error("Creation Failed", msg);
    });
  };

  const derived = useMemo(() => {
    const pq = ui.productQuery.trim().toLowerCase();
    const filteredProducts = !pq
      ? initialData.products
      : initialData.products.filter(
          (p) =>
            p.name.toLowerCase().includes(pq) ||
            p.collectionName.toLowerCase().includes(pq) ||
            p.categoryName.toLowerCase().includes(pq)
        );
    const lowStockProducts = [...initialData.products]
      .filter((p) => p.totalStock <= 5)
      .sort((a, b) => a.totalStock - b.totalStock);
    const total = initialData.orders.length;
    const orderStatusSummary: OrderStatusMetric[] = PIPELINE_STATUSES.map(({ status, label }) => {
      const count = initialData.orders.filter((o) => o.status === status).length;
      return {
        status,
        label,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });
    return { filteredProducts, lowStockProducts, orderStatusSummary };
  }, [ui.productQuery, initialData.orders, initialData.products]);

  return {
    activeTab: ui.activeTab,
    setActiveTab: (activeTab: AdminTab) =>
      setUi((prev) => ({ ...prev, activeTab, isSidebarOpen: false })),
    isSidebarOpen: ui.isSidebarOpen,
    setIsSidebarOpen: (isSidebarOpen: boolean) => setUi((prev) => ({ ...prev, isSidebarOpen })),
    isPending,
    message: ui.message,
    error: ui.error,
    isProductModalOpen: ui.isProductModalOpen,
    setIsProductModalOpen: (isProductModalOpen: boolean) =>
      setUi((prev) => ({ ...prev, isProductModalOpen })),
    searchProductQuery: ui.productQuery,
    setSearchProductQuery: (productQuery: string) => setUi((prev) => ({ ...prev, productQuery })),
    ...orderState,
    ...derived,
    handleUpdateProductStatus,
    handleCreateProduct,
  };
}
