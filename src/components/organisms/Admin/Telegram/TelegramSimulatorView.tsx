"use client";

import type { FC } from "react";
import type { TelegramSimulatorInitialDataDTO } from "@/models/types/telegram";
import { useTelegramSimulatorViewModel } from "@/hooks/useTelegramSimulatorViewModel";
import { AdminSubpageHeader } from "@/components/organisms/Admin/AdminSubpageHeader";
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
      <AdminSubpageHeader
        activeSection="telegram"
        eyebrow={`FR-041 / OWNER SESSION — ${initialData.ownerName}`}
        title="Telegram Business Assistant Simulator"
        subtitle="Run read-only monitoring commands (/sales_today, /summary, /low_stock, /recent_orders) and inspect idempotent notification logs."
      />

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
