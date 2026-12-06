"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AssistantChatResponseDTO, AssistantMessageDTO } from "@/models/types/assistant";
import { notify } from "@/lib/notify";

export const INITIAL_SUGGESTIONS = [
  "Recommend under Rp750k",
  "Show TACTIX gear",
  "How does checkout work?",
  "Check my latest order",
] as const;

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useChatAssistantViewModel() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessageDTO[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endOfListRef = useRef<HTMLDivElement>(null);

  const openDrawer = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsOpen(false);
    window.requestAnimationFrame(() => {
      launcherRef.current?.focus();
    });
  }, []);

  // Focus input when opened & support Escape key
  useEffect(() => {
    if (!isOpen) return;
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDrawer();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeDrawer]);

  // Auto-scroll to latest message
  useEffect(() => {
    endOfListRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading]);

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? input).trim();
      if (!text || isLoading) return;

      const userMessage: AssistantMessageDTO = {
        id: createMessageId(),
        role: "user",
        content: text,
        createdAt: new Date().toISOString(),
      };

      const historyPayload = messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 500),
      }));

      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setError(null);
      setIsRateLimited(false);
      setIsLoading(true);

      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, history: historyPayload }),
        });

        if (res.status === 429) {
          setIsRateLimited(true);
          const msg = "Too many requests. Please wait a moment before sending another message.";
          setError(msg);
          notify.warning("Rate Limit Reached", msg);
          return;
        }

        if (!res.ok) {
          throw new Error("Assistant is temporarily unavailable.");
        }

        const data = (await res.json()) as AssistantChatResponseDTO;
        const assistantMessage: AssistantMessageDTO = {
          id: createMessageId(),
          role: "assistant",
          content: data.reply,
          products: data.products,
          suggestions: data.suggestions,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch {
        const msg = "Assistant is temporarily unavailable. Try one of the quick suggestions below.";
        setError(msg);
        notify.error("Assistant Unavailable", msg);
        setMessages((prev) => [
          ...prev,
          {
            id: createMessageId(),
            role: "assistant",
            content:
              "I couldn't reach the catalog service right now. You can browse /shop directly or retry in a moment.",
            suggestions: [...INITIAL_SUGGESTIONS],
            createdAt: new Date().toISOString(),
            isError: true,
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [input, isLoading, messages]
  );

  const resetConversation = useCallback(() => {
    setMessages([]);
    setInput("");
    setError(null);
    setIsRateLimited(false);
    inputRef.current?.focus();
  }, []);

  return {
    isOpen,
    messages,
    input,
    setInput,
    isLoading,
    error,
    isRateLimited,
    launcherRef,
    inputRef,
    endOfListRef,
    openDrawer,
    closeDrawer,
    sendMessage,
    resetConversation,
  };
}
