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

interface ChatState {
  isOpen: boolean;
  messages: AssistantMessageDTO[];
  input: string;
  isLoading: boolean;
  error: string | null;
  isRateLimited: boolean;
}

const INITIAL_CHAT_STATE: ChatState = {
  isOpen: false,
  messages: [],
  input: "",
  isLoading: false,
  error: null,
  isRateLimited: false,
};

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useChatAssistantViewModel() {
  const [state, setState] = useState<ChatState>(INITIAL_CHAT_STATE);

  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endOfListRef = useRef<HTMLDivElement>(null);

  const openDrawer = () => setState((prev) => ({ ...prev, isOpen: true }));

  const closeDrawer = () => {
    setState((prev) => ({ ...prev, isOpen: false }));
    window.requestAnimationFrame(() => {
      launcherRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!state.isOpen) return;
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setState((prev) => ({ ...prev, isOpen: false }));
        window.requestAnimationFrame(() => launcherRef.current?.focus());
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state.isOpen]);

  useEffect(() => {
    endOfListRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [state.messages, state.isLoading]);

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? state.input).trim();
      if (!text || state.isLoading) return;

      const userMessage: AssistantMessageDTO = {
        id: createMessageId(),
        role: "user",
        content: text,
        createdAt: new Date().toISOString(),
      };

      const historyPayload = state.messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 500),
      }));

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, userMessage],
        input: "",
        error: null,
        isRateLimited: false,
        isLoading: true,
      }));

      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, history: historyPayload }),
        });

        if (res.status === 429) {
          const msg = "Too many requests. Please wait a moment before sending another message.";
          setState((prev) => ({ ...prev, isRateLimited: true, error: msg }));
          notify.warning("Rate Limit Reached", msg);
          return;
        }

        if (!res.ok) throw new Error("Assistant is temporarily unavailable.");

        const data = (await res.json()) as AssistantChatResponseDTO;
        const assistantMessage: AssistantMessageDTO = {
          id: createMessageId(),
          role: "assistant",
          content: data.reply,
          products: data.products,
          suggestions: data.suggestions,
          createdAt: new Date().toISOString(),
        };

        setState((prev) => ({ ...prev, messages: [...prev.messages, assistantMessage] }));
      } catch {
        const msg = "Assistant is temporarily unavailable. Try one of the quick suggestions below.";
        notify.error("Assistant Unavailable", msg);
        setState((prev) => ({
          ...prev,
          error: msg,
          messages: [
            ...prev.messages,
            {
              id: createMessageId(),
              role: "assistant",
              content:
                "I couldn't reach the catalog service right now. You can browse /shop directly or retry in a moment.",
              suggestions: [...INITIAL_SUGGESTIONS],
              createdAt: new Date().toISOString(),
              isError: true,
            },
          ],
        }));
      } finally {
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    },
    [state.input, state.isLoading, state.messages]
  );

  const resetConversation = () => {
    setState((prev) => ({
      ...prev,
      messages: [],
      input: "",
      error: null,
      isRateLimited: false,
    }));
    inputRef.current?.focus();
  };

  return {
    isOpen: state.isOpen,
    messages: state.messages,
    input: state.input,
    setInput: (input: string) => setState((prev) => ({ ...prev, input })),
    isLoading: state.isLoading,
    error: state.error,
    isRateLimited: state.isRateLimited,
    launcherRef,
    inputRef,
    endOfListRef,
    openDrawer,
    closeDrawer,
    sendMessage,
    resetConversation,
  };
}
