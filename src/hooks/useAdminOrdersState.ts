"use client";

import { useEffect, useState, type TransitionStartFunction } from "react";
import type { AdminOrderDTO, AdminOrderStatus } from "@/models/types/admin";
import {
  adminExpireOrdersNowAction,
  adminListOrdersAction,
  adminUpdateOrderStatusAction,
} from "@/actions/admin-order.actions";
import { notify } from "@/lib/notify";

export type AdminOrderFilter = "ALL" | AdminOrderStatus;

interface UseAdminOrdersStateParams {
  initialOrders: AdminOrderDTO[];
  isOrdersTabActive: boolean;
  startTransition: TransitionStartFunction;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  onRefresh: () => void;
}

export function useAdminOrdersState({
  initialOrders,
  isOrdersTabActive,
  startTransition,
  onSuccess,
  onError,
  onRefresh,
}: UseAdminOrdersStateParams) {
  const [state, setState] = useState({
    selectedOrder: null as string | null,
    courier: "",
    tracking: "",
    newStatus: "PROCESSING" as AdminOrderStatus,
    orderQuery: "",
    orderStatus: "ALL" as AdminOrderFilter,
    orderFrom: "",
    orderTo: "",
    orderPage: 1,
    orders: initialOrders,
    total: initialOrders.length,
  });

  useEffect(() => {
    if (!isOrdersTabActive) return;
    const timer = window.setTimeout(() => {
      startTransition(async () => {
        const result = await adminListOrdersAction({
          ...(state.orderStatus === "ALL" ? {} : { status: state.orderStatus }),
          ...(state.orderQuery ? { query: state.orderQuery } : {}),
          ...(state.orderFrom ? { from: state.orderFrom } : {}),
          ...(state.orderTo ? { to: state.orderTo } : {}),
          page: state.orderPage,
        });
        if (result.ok) {
          setState((prev) => ({
            ...prev,
            orders: result.data.orders,
            total: result.data.total,
          }));
          return;
        }
        onError(result.message);
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    isOrdersTabActive,
    state.orderFrom,
    state.orderPage,
    state.orderQuery,
    state.orderStatus,
    state.orderTo,
    startTransition,
    onError,
  ]);

  const handleUpdateOrderStatus = async (orderId: string) => {
    startTransition(async () => {
      const result = await adminUpdateOrderStatusAction({
        orderId,
        toStatus: state.newStatus,
        courier: state.courier,
        trackingNo: state.tracking,
      });
      if (result.ok) {
        const msg = "Order updated.";
        setState((prev) => ({
          ...prev,
          selectedOrder: null,
          orders: prev.orders.map((order) => (order.id === result.data.id ? result.data : order)),
        }));
        onSuccess(msg);
        notify.success("Order Updated", msg);
        onRefresh();
        return;
      }
      onError(result.message);
      notify.error("Update Failed", result.message);
    });
  };

  const handleExpireOrders = () => {
    startTransition(async () => {
      const result = await adminExpireOrdersNowAction();
      if (result.ok) {
        const msg = `${result.data.expiredCount} overdue order(s) expired.`;
        onSuccess(msg);
        notify.success("Expiry Completed", msg);
        onRefresh();
        return;
      }
      onError(result.message);
      notify.error("Expiry Failed", result.message);
    });
  };

  return {
    selectedOrder: state.selectedOrder,
    setSelectedOrder: (selectedOrder: string | null) =>
      setState((prev) => ({ ...prev, selectedOrder })),
    orderCourier: state.courier,
    setOrderCourier: (courier: string) => setState((prev) => ({ ...prev, courier })),
    orderTracking: state.tracking,
    setOrderTracking: (tracking: string) => setState((prev) => ({ ...prev, tracking })),
    orderNewStatus: state.newStatus,
    setOrderNewStatus: (newStatus: AdminOrderStatus) =>
      setState((prev) => ({ ...prev, newStatus })),
    searchOrderQuery: state.orderQuery,
    setSearchOrderQuery: (orderQuery: string) =>
      setState((prev) => ({ ...prev, orderQuery, orderPage: 1 })),
    orderStatusFilter: state.orderStatus,
    setOrderStatusFilter: (orderStatus: AdminOrderFilter) =>
      setState((prev) => ({ ...prev, orderStatus, orderPage: 1 })),
    orderFrom: state.orderFrom,
    setOrderFrom: (orderFrom: string) => setState((prev) => ({ ...prev, orderFrom, orderPage: 1 })),
    orderTo: state.orderTo,
    setOrderTo: (orderTo: string) => setState((prev) => ({ ...prev, orderTo, orderPage: 1 })),
    orderPage: state.orderPage,
    setOrderPage: (orderPage: number) => setState((prev) => ({ ...prev, orderPage })),
    filteredOrders: state.orders,
    hasNextOrderPage: state.orderPage * 20 < state.total,
    handleUpdateOrderStatus,
    handleExpireOrders,
  };
}
