"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  AdminDashboardDataDTO,
  AdminOrderStatus,
  AdminProductStatus,
} from "@/models/types/admin";
import {
  adminUpdateOrderStatusAction,
  adminUpdateProductStatusAction,
} from "@/actions/admin.actions";
import { adminCreateProductAction } from "@/actions/admin-product.actions";
import { notify } from "@/lib/notify";

export type AdminTab = "overview" | "orders" | "products";
export type AdminOrderFilter = "ALL" | AdminOrderStatus;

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
    message: null as string | null,
    error: null as string | null,
  });

  const [orderForm, setOrderForm] = useState({
    selectedOrder: null as string | null,
    courier: "",
    tracking: "",
    newStatus: "PROCESSING" as AdminOrderStatus,
  });

  const [filters, setFilters] = useState({
    orderQuery: "",
    orderStatus: "ALL" as AdminOrderFilter,
    productQuery: "",
  });

  const clearFeedback = () => setUi((prev) => ({ ...prev, message: null, error: null }));

  const selectTab = (tab: AdminTab) => {
    setUi((prev) => ({ ...prev, activeTab: tab, isSidebarOpen: false }));
  };

  const handleUpdateOrderStatus = async (orderId: string) => {
    clearFeedback();
    startTransition(async () => {
      const result = await adminUpdateOrderStatusAction({
        orderId,
        status: orderForm.newStatus,
        shippingCourier: orderForm.courier,
        trackingNumber: orderForm.tracking,
      });

      if (result.success) {
        const msg = result.message || "Order updated.";
        setUi((prev) => ({ ...prev, message: msg }));
        setOrderForm((prev) => ({ ...prev, selectedOrder: null }));
        notify.success("Order Updated", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to update order.";
        setUi((prev) => ({ ...prev, error: msg }));
        notify.error("Update Failed", msg);
      }
    });
  };

  const handleUpdateProductStatus = async (productId: string, newStatus: AdminProductStatus) => {
    clearFeedback();
    startTransition(async () => {
      const result = await adminUpdateProductStatusAction({ productId, status: newStatus });
      if (result.success) {
        const msg = result.message || "Product status updated.";
        setUi((prev) => ({ ...prev, message: msg }));
        notify.success("Catalog Updated", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to update product.";
        setUi((prev) => ({ ...prev, error: msg }));
        notify.error("Update Failed", msg);
      }
    });
  };

  const handleCreateProduct = async (formData: {
    name: string;
    price: number;
    description: string;
    collectionSlug: string;
    categorySlug: string;
    material: string;
    fit: "SLIM" | "REGULAR" | "RELAXED";
    status: "ACTIVE" | "DRAFT";
  }) => {
    clearFeedback();
    startTransition(async () => {
      const result = await adminCreateProductAction(formData);
      if (result.success) {
        const msg = result.message || "Product created successfully.";
        setUi((prev) => ({ ...prev, message: msg, isProductModalOpen: false }));
        notify.success("Product Created", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to create product.";
        setUi((prev) => ({ ...prev, error: msg }));
        notify.error("Creation Failed", msg);
      }
    });
  };

  const derived = useMemo(() => {
    const oq = filters.orderQuery.trim().toLowerCase();
    const filteredOrders = initialData.orders.filter((o) => {
      const matchesStatus = filters.orderStatus === "ALL" || o.status === filters.orderStatus;
      if (!matchesStatus) return false;
      if (!oq) return true;
      return (
        o.orderNumber.toLowerCase().includes(oq) ||
        o.customerEmail.toLowerCase().includes(oq) ||
        o.customerName.toLowerCase().includes(oq)
      );
    });

    const pq = filters.productQuery.trim().toLowerCase();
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

    return { filteredOrders, filteredProducts, lowStockProducts, orderStatusSummary };
  }, [filters, initialData.orders, initialData.products]);

  return {
    activeTab: ui.activeTab,
    setActiveTab: selectTab,
    isSidebarOpen: ui.isSidebarOpen,
    setIsSidebarOpen: (open: boolean) => setUi((prev) => ({ ...prev, isSidebarOpen: open })),
    isPending,
    message: ui.message,
    error: ui.error,
    isProductModalOpen: ui.isProductModalOpen,
    setIsProductModalOpen: (open: boolean) =>
      setUi((prev) => ({ ...prev, isProductModalOpen: open })),
    selectedOrder: orderForm.selectedOrder,
    setSelectedOrder: (id: string | null) =>
      setOrderForm((prev) => ({ ...prev, selectedOrder: id })),
    orderCourier: orderForm.courier,
    setOrderCourier: (courier: string) => setOrderForm((prev) => ({ ...prev, courier })),
    orderTracking: orderForm.tracking,
    setOrderTracking: (tracking: string) => setOrderForm((prev) => ({ ...prev, tracking })),
    orderNewStatus: orderForm.newStatus,
    setOrderNewStatus: (newStatus: AdminOrderStatus) =>
      setOrderForm((prev) => ({ ...prev, newStatus })),
    searchOrderQuery: filters.orderQuery,
    setSearchOrderQuery: (orderQuery: string) => setFilters((prev) => ({ ...prev, orderQuery })),
    orderStatusFilter: filters.orderStatus,
    setOrderStatusFilter: (orderStatus: AdminOrderFilter) =>
      setFilters((prev) => ({ ...prev, orderStatus })),
    searchProductQuery: filters.productQuery,
    setSearchProductQuery: (productQuery: string) =>
      setFilters((prev) => ({ ...prev, productQuery })),
    ...derived,
    handleUpdateOrderStatus,
    handleUpdateProductStatus,
    handleCreateProduct,
  };
}
