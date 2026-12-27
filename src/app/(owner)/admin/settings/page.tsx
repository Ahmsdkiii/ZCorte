import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buildPageMetadata } from "@/lib/metadata";
import { getAdminSettingsDataAction } from "@/actions/admin-settings.actions";
import { AdminSettingsView } from "@/components/organisms/Admin/Ops/AdminSettingsView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Operational Settings & Brand Story — ZCorté Owner HQ",
  description:
    "Configure shipping rates, low-stock thresholds, and live EKRAF Brand Story content.",
  path: "/admin/settings",
});

export default async function AdminSettingsPage() {
  const result = await getAdminSettingsDataAction();
  if (!result.success || !result.data) {
    redirect("/admin/login?callbackUrl=/admin/settings");
  }

  return <AdminSettingsView initialData={result.data} />;
}
