"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  simulatorRunCommandAction,
  syncTelegramAlertsAction,
} from "@/actions/telegram-simulator.actions";
import { notify } from "@/lib/notify";
import type {
  TelegramMessageDTO,
  TelegramNotificationDTO,
  TelegramNotificationType,
} from "@/models/types/telegram";

export type NotificationFilter = "ALL" | TelegramNotificationType;

export const QUICK_COMMANDS = [
  "/summary",
  "/sales_today",
  "/low_stock",
  "/recent_orders",
  "/pending_orders",
  "/top_products",
  "/help",
] as const;

function createMsgId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface SimulatorState {
  commandInput: string;
  messages: TelegramMessageDTO[];
  notificationFilter: NotificationFilter;
  statusMessage: string | null;
  errorMessage: string | null;
}

export function useTelegramSimulatorViewModel(notifications: TelegramNotificationDTO[]) {
  const router = useRouter();
  const [isRunning, startCommandTransition] = useTransition();
  const [isSyncing, startSyncTransition] = useTransition();
  const consoleEndRef = useRef<HTMLDivElement>(null);

  const [state, setState] = useState<SimulatorState>(() => ({
    commandInput: "",
    messages: [
      {
        id: "welcome-bot",
        sender: "bot",
        text: "ZCORTÉ OWNER BOT (R0 SIMULATOR READY)\nSelect a quick command above or type /help to monitor live PostgreSQL metrics.",
        createdAt: new Date().toISOString(),
      },
    ],
    notificationFilter: "ALL",
    statusMessage: null,
    errorMessage: null,
  }));

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [state.messages, isRunning]);

  const executeCommand = (raw?: string) => {
    const text = (raw ?? state.commandInput).trim();
    if (!text || isRunning) return;

    setState((prev) => ({
      ...prev,
      errorMessage: null,
      commandInput: "",
      messages: [
        ...prev.messages,
        {
          id: createMsgId(),
          sender: "owner",
          command: text,
          text,
          createdAt: new Date().toISOString(),
        },
      ],
    }));

    startCommandTransition(async () => {
      const result = await simulatorRunCommandAction(text);
      if (result.success && result.data) {
        const replyText = result.data.reply;
        setState((prev) => ({
          ...prev,
          messages: [
            ...prev.messages,
            {
              id: createMsgId(),
              sender: "bot",
              text: replyText,
              createdAt: new Date().toISOString(),
            },
          ],
        }));
      } else {
        const msg = result.error || "Command execution failed.";
        setState((prev) => ({ ...prev, errorMessage: msg }));
        notify.error("Command Failed", msg);
      }
    });
  };

  const syncAlerts = () => {
    setState((prev) => ({ ...prev, statusMessage: null, errorMessage: null }));

    startSyncTransition(async () => {
      const result = await syncTelegramAlertsAction();
      if (result.success) {
        const msg = result.message || "Live alerts synced.";
        setState((prev) => ({ ...prev, statusMessage: msg }));
        notify.success("Alerts Synced", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to sync alerts.";
        setState((prev) => ({ ...prev, errorMessage: msg }));
        notify.error("Sync Failed", msg);
      }
    });
  };

  const clearConsole = () => {
    setState((prev) => ({
      ...prev,
      messages: [
        {
          id: createMsgId(),
          sender: "bot",
          text: "Console cleared. Type /help or click a monitoring command chip.",
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  };

  const filteredNotifications = useMemo(() => {
    if (state.notificationFilter === "ALL") return notifications;
    return notifications.filter((n) => n.type === state.notificationFilter);
  }, [state.notificationFilter, notifications]);

  return {
    commandInput: state.commandInput,
    setCommandInput: (commandInput: string) => setState((prev) => ({ ...prev, commandInput })),
    messages: state.messages,
    isRunning,
    isSyncing,
    notificationFilter: state.notificationFilter,
    setNotificationFilter: (notificationFilter: NotificationFilter) =>
      setState((prev) => ({ ...prev, notificationFilter })),
    filteredNotifications,
    statusMessage: state.statusMessage,
    errorMessage: state.errorMessage,
    consoleEndRef,
    executeCommand,
    syncAlerts,
    clearConsole,
  };
}
