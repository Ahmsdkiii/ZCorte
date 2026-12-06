"use client";

import type { FC } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { TelegramSimulatorInitialDataDTO } from "@/models/types/telegram";
import { useTelegramSimulatorViewModel } from "@/hooks/useTelegramSimulatorViewModel";
import { TelegramCommandConsole } from "@/components/organisms/Admin/Telegram/TelegramCommandConsole";
import { TelegramNotificationInbox } from "@/components/organisms/Admin/Telegram/TelegramNotificationInbox";

interface TelegramSimulatorViewProps {
  initialData: TelegramSimulatorInitialDataDTO;
}

export const TelegramSimulatorView: FC<TelegramSimulatorViewProps> = ({ initialData }) => {
  const {
    commandInput,
    setCommandInput,
    messages,
    isRunning,
    isSyncing,
    notificationFilter,
    setNotificationFilter,
    filteredNotifications,
    statusMessage,
    errorMessage,
    consoleEndRef,
    executeCommand,
    syncAlerts,
    clearConsole,
  } = useTelegramSimulatorViewModel(initialData.notifications);

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* TOP BAR */}
      <header className="sticky top-0 z-20 border-b border-line bg-surface-raised/90 px-4 py-4 backdrop-blur-sm sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-muted hover:text-ink"
            >
              <ArrowLeft size={13} />
              <span>Back to Command Center</span>
            </Link>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight uppercase text-ink">
              Telegram Business Assistant Simulator
            </h1>
          </div>

          <div className="flex items-center gap-2 border border-line bg-surface px-3 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-ink">
            <ShieldCheck size={13} className="text-status-success" />
            <span>{initialData.ownerName}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-8">
        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="border border-status-success/40 bg-emerald-50 px-4 py-3 text-xs text-status-success"
          >
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            aria-live="assertive"
            className="border border-status-error/40 bg-red-50 px-4 py-3 text-xs text-status-error"
          >
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <TelegramCommandConsole
              messages={messages}
              commandInput={commandInput}
              setCommandInput={setCommandInput}
              isRunning={isRunning}
              onExecute={executeCommand}
              onClear={clearConsole}
              consoleEndRef={consoleEndRef}
            />
          </div>

          <div className="lg:col-span-5">
            <TelegramNotificationInbox
              notifications={filteredNotifications}
              filter={notificationFilter}
              onFilterChange={setNotificationFilter}
              onSyncAlerts={syncAlerts}
              isSyncing={isSyncing}
            />
          </div>
        </div>
      </main>
    </div>
  );
};
