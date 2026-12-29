import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buildPageMetadata } from "@/lib/metadata";
import { getTelegramSimulatorDataAction } from "@/actions/telegram-simulator.actions";
import { TelegramSimulatorView } from "@/components/organisms/Admin/Telegram/TelegramSimulatorView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Telegram Business Assistant Simulator — ZCorté Owner HQ",
  description:
    "Owner R0 simulator for automated Telegram notifications and live read-only business monitoring commands.",
  path: "/admin/telegram",
});

export default async function AdminTelegramPage() {
  const result = await getTelegramSimulatorDataAction();

  if (!result.success || !result.data) {
    redirect("/admin/login?callbackUrl=/admin/telegram");
  }

  return <TelegramSimulatorView initialData={result.data} />;
}
