import type { FC } from "react";
import type { AdminOrderFilter } from "@/hooks/useAdminViewModel";

interface AdminOrdersToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: AdminOrderFilter;
  onStatusFilterChange: (status: AdminOrderFilter) => void;
  orderFrom: string;
  onOrderFromChange: (value: string) => void;
  orderTo: string;
  onOrderToChange: (value: string) => void;
  onExpireOrders: () => void;
  isPending: boolean;
}

interface AdminOrdersPaginationProps {
  orderPage: number;
  hasNextPage: boolean;
  isPending: boolean;
  onOrderPageChange: (page: number) => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ value: AdminOrderFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "PENDING_PAYMENT", label: "Pending" },
  { value: "PAID", label: "Paid" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "EXPIRED", label: "Expired" },
];

export const AdminOrdersToolbar: FC<AdminOrdersToolbarProps> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  orderFrom,
  onOrderFromChange,
  orderTo,
  onOrderToChange,
  onExpireOrders,
  isPending,
}) => (
  <>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow text-muted">ORDER FULFILLMENT</p>
        <h2 id="orders-table-heading" className="mt-1 text-xl font-bold tracking-tight text-ink">
          Incoming Orders Management
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Track transactions, update fulfillment status, and assign dispatch courier details.
        </p>
      </div>
      <input
        type="search"
        aria-label="Search orders"
        placeholder="Search order number, name, or email..."
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        className="w-full border border-control bg-surface-raised px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none sm:w-72"
      />
    </div>

    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter orders by status">
        {FILTER_OPTIONS.map((opt) => {
          const active = statusFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onStatusFilterChange(opt.value)}
              className={`border px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                active
                  ? "border-cinematic-bg bg-cinematic-bg text-cinematic-text"
                  : "border-line bg-surface-raised text-muted hover:border-ink hover:text-ink"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <label className="grid gap-1 text-[10px] font-semibold uppercase text-muted">
        From
        <input
          type="date"
          value={orderFrom}
          onChange={(event) => onOrderFromChange(event.target.value)}
          className="border border-control bg-surface px-2 py-1.5 text-xs text-ink"
        />
      </label>
      <label className="grid gap-1 text-[10px] font-semibold uppercase text-muted">
        To
        <input
          type="date"
          value={orderTo}
          onChange={(event) => onOrderToChange(event.target.value)}
          className="border border-control bg-surface px-2 py-1.5 text-xs text-ink"
        />
      </label>
      <button
        type="button"
        disabled={isPending}
        onClick={onExpireOrders}
        className="border border-control px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase text-ink hover:border-ink disabled:opacity-50"
      >
        {isPending ? "Working..." : "Expire overdue"}
      </button>
    </div>
  </>
);

export const AdminOrdersPagination: FC<AdminOrdersPaginationProps> = ({
  orderPage,
  hasNextPage,
  isPending,
  onOrderPageChange,
}) => (
  <div className="flex items-center justify-end gap-2" aria-label="Orders pagination">
    <button
      type="button"
      disabled={isPending || orderPage === 1}
      onClick={() => onOrderPageChange(orderPage - 1)}
      className="border border-control px-3 py-1.5 text-[10px] font-semibold uppercase disabled:opacity-50"
    >
      Previous
    </button>
    <span className="text-[10px] font-semibold tracking-wider uppercase text-muted">
      Page {orderPage}
    </span>
    <button
      type="button"
      disabled={isPending || !hasNextPage}
      onClick={() => onOrderPageChange(orderPage + 1)}
      className="border border-control px-3 py-1.5 text-[10px] font-semibold uppercase disabled:opacity-50"
    >
      Next
    </button>
  </div>
);
