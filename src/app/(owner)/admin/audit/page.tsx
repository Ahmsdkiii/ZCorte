import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buildPageMetadata } from "@/lib/metadata";
import { getAdminAuditLogsAction } from "@/actions/admin-audit.actions";
import { AdminAuditView } from "@/components/organisms/Admin/Ops/AdminAuditView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Owner Audit Log — ZCorté Owner HQ",
  description:
    "Immutable read-only governance audit trail of owner actions across web and Telegram.",
  path: "/admin/audit",
});

export default async function AdminAuditPage() {
  const result = await getAdminAuditLogsAction();
  if (!result.success || !result.data) {
    redirect("/admin/login?callbackUrl=/admin/audit");
  }

  return <AdminAuditView logs={result.data} />;
}
