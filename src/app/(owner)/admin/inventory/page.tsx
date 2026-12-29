import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buildPageMetadata } from "@/lib/metadata";
import { getAdminInventoryDataAction } from "@/actions/admin-inventory.actions";
import { AdminInventoryView } from "@/components/organisms/Admin/Ops/AdminInventoryView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Inventory Management — ZCorté Owner HQ",
  description: "Manage per-variant stock levels, thresholds, and review inventory movements.",
  path: "/admin/inventory",
});

export default async function AdminInventoryPage() {
  const result = await getAdminInventoryDataAction();
  if (!result.success || !result.data) {
    redirect("/admin/login?callbackUrl=/admin/inventory");
  }

  return <AdminInventoryView initialData={result.data} />;
}
