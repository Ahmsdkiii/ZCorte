"use client";

import type { FormEvent } from "react";
import { usePathname } from "next/navigation";
import { MessageSquare, RotateCcw, Send, X } from "lucide-react";
import { useChatAssistantViewModel } from "@/hooks/useChatAssistantViewModel";
import { ChatMessageList } from "@/components/compound/ChatAssistant/ChatMessageList";

export function ChatAssistantDrawer() {
  const pathname = usePathname();
  const {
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
  } = useChatAssistantViewModel();

  // FR-031 AC: Never obscure checkout action buttons on mobile
  if (pathname.startsWith("/checkout")) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage();
  };

  return (
    <>
      {/* FLOATING LAUNCHER */}
      <button
        ref={launcherRef}
        type="button"
        onClick={openDrawer}
        aria-label="Open ZCorté Shopping Assistant"
        aria-expanded={isOpen}
        aria-controls="zcorte-assistant-drawer"
        className="fixed right-5 bottom-5 z-30 inline-flex min-h-12 items-center gap-2.5 border border-cinematic-border bg-cinematic-bg px-4 py-3 text-[10px] font-semibold tracking-[0.14em] uppercase text-cinematic-text shadow-xl transition-colors hover:bg-button-hover print:hidden"
      >
        <MessageSquare size={15} />
        <span className="hidden sm:inline">Assistant</span>
      </button>

      {/* SLIDE-OVER DRAWER / MOBILE BOTTOM SHEET */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch print:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={closeDrawer}
            aria-hidden="true"
          />

          <section
            id="zcorte-assistant-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="assistant-drawer-title"
            className="relative z-10 flex h-[82svh] w-full flex-col border-t border-line bg-surface-raised shadow-2xl sm:h-full sm:max-w-[420px] sm:border-t-0 sm:border-l"
          >
            {/* HEADER */}
            <header className="flex items-center justify-between border-b border-cinematic-border bg-cinematic-bg px-5 py-4 text-cinematic-text">
              <div>
                <p className="eyebrow text-[8px] text-cinematic-muted/80">
                  ZCORTÉ / LIVE CATALOG GUIDE
                </p>
                <h2
                  id="assistant-drawer-title"
                  className="mt-0.5 font-display text-base font-bold tracking-tight uppercase"
                >
                  Shopping Assistant
                </h2>
              </div>

              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={resetConversation}
                    aria-label="Restart conversation"
                    title="Restart conversation"
                    className="flex h-9 w-9 items-center justify-center text-cinematic-muted transition-colors hover:text-cinematic-text"
                  >
                    <RotateCcw size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Close shopping assistant"
                  className="flex h-9 w-9 items-center justify-center text-cinematic-muted transition-colors hover:text-cinematic-text"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            {/* MESSAGE LOG WITH ARIA-LIVE */}
            <ChatMessageList
              messages={messages}
              isLoading={isLoading}
              error={error}
              onSelectSuggestion={(prompt) => void sendMessage(prompt)}
              onNavigateProduct={closeDrawer}
              endOfListRef={endOfListRef}
            />

            {/* COMPOSER FORM */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-line bg-surface-raised p-3 sm:p-4"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={500}
                  disabled={isLoading || isRateLimited}
                  aria-label="Ask ZCorté Shopping Assistant"
                  placeholder="Ask about gear, budget, or orders..."
                  className="min-h-11 flex-1 border border-control bg-surface px-3 py-2 text-xs text-ink placeholder:text-muted/80 focus:border-ink focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isLoading || isRateLimited || !input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center border border-button bg-button text-button-text transition-colors hover:bg-button-hover disabled:opacity-40"
                >
                  <Send size={15} />
                </button>
              </div>
              <p className="mt-1.5 text-[10px] text-muted">
                Product prices &amp; stock are verified directly from PostgreSQL.
              </p>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
