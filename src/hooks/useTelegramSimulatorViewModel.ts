"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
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

export function useTelegramSimulatorViewModel(notifications: TelegramNotificationDTO[]) {
  const router = useRouter();
  const [isRunning, startCommandTransition] = useTransition();
  const [isSyncing, startSyncTransition] = useTransition();

  const [commandInput, setCommandInput] = useState("");
  const [messages, setMessages] = useState<TelegramMessageDTO[]>([
    {
      id: "welcome-bot",
      sender: "bot",
      text: "ZCORTÉ OWNER BOT (R0 SIMULATOR READY)\nSelect a quick command above or type /help to monitor live PostgreSQL metrics.",
      createdAt: new Date().toISOString(),
    },
  ]);

  const [notificationFilter, setNotificationFilter] = useState<NotificationFilter>("ALL");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isRunning]);

  const executeCommand = useCallback(
    (raw?: string) => {
      const text = (raw ?? commandInput).trim();
      if (!text || isRunning) return;

      setErrorMessage(null);
      setCommandInput("");

      setMessages((prev) => [
        ...prev,
        {
          id: createMsgId(),
          sender: "owner",
          command: text,
          text,
          createdAt: new Date().toISOString(),
        },
      ]);

      startCommandTransition(async () => {
        const result = await simulatorRunCommandAction(text);
        if (result.success && result.data) {
          setMessages((prev) => [
            ...prev,
            {
              id: createMsgId(),
              sender: "bot",
              text: result.data?.reply ?? "",
              createdAt: new Date().toISOString(),
            },
          ]);
        } else {
          const msg = result.error || "Command execution failed.";
          setErrorMessage(msg);
          notify.error("Command Failed", msg);
        }
      });
    },
    [commandInput, isRunning]
  );

  const syncAlerts = useCallback(() => {
    setStatusMessage(null);
    setErrorMessage(null);

    startSyncTransition(async () => {
      const result = await syncTelegramAlertsAction();
      if (result.success) {
        const msg = result.message || "Live alerts synced.";
        setStatusMessage(msg);
        notify.success("Alerts Synced", msg);
        router.refresh();
      } else {
        const msg = result.error || "Failed to sync alerts.";
        setErrorMessage(msg);
        notify.error("Sync Failed", msg);
      }
    });
  }, [router]);

  const clearConsole = useCallback(() => {
    setMessages([
      {
        id: createMsgId(),
        sender: "bot",
        text: "Console cleared. Type /help or click a monitoring command chip.",
        createdAt: new Date().toISOString(),
      },
    ]);
  }, []);

  const filteredNotifications = useMemo(() => {
    if (notificationFilter === "ALL") return notifications;
    return notifications.filter((n) => n.type === notificationFilter);
  }, [notificationFilter, notifications]);

  return {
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
  };
}
