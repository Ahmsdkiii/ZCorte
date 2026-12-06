import type { FC, RefObject } from "react";
import { Loader2, Sparkles } from "lucide-react";
import type { AssistantMessageDTO } from "@/models/types/assistant";
import { INITIAL_SUGGESTIONS } from "@/hooks/useChatAssistantViewModel";
import { ChatProductCard } from "@/components/compound/ChatAssistant/ChatProductCard";

interface ChatMessageListProps {
  messages: AssistantMessageDTO[];
  isLoading: boolean;
  error: string | null;
  onSelectSuggestion: (prompt: string) => void;
  onNavigateProduct: () => void;
  endOfListRef: RefObject<HTMLDivElement | null>;
}

export const ChatMessageList: FC<ChatMessageListProps> = ({
  messages,
  isLoading,
  error,
  onSelectSuggestion,
  onNavigateProduct,
  endOfListRef,
}) => {
  return (
    <div
      role="log"
      aria-live="polite"
      aria-relevant="additions text"
      aria-label="Shopping assistant conversation"
      className="flex-1 space-y-4 overflow-y-auto bg-surface px-4 py-5"
    >
      {messages.length === 0 ? (
        <div className="space-y-5 border border-line bg-surface-raised p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-cinematic-bg text-cinematic-text">
              <Sparkles size={15} />
            </div>
            <div>
              <p className="eyebrow text-muted">ZCORTÉ CONCIERGE</p>
              <p className="mt-1 text-xs leading-relaxed text-ink">
                Ask for technical silhouettes by collection, budget, or category — every product
                card is pulled live from our catalog database.
              </p>
            </div>
          </div>

          <div>
            <p className="eyebrow mb-2 text-[9px] text-muted">SUGGESTED PROMPTS</p>
            <div className="flex flex-wrap gap-2">
              {INITIAL_SUGGESTIONS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSelectSuggestion(prompt)}
                  className="border border-control bg-surface px-2.5 py-1.5 text-left text-[11px] font-medium text-ink transition-colors hover:border-ink hover:bg-cinematic-bg hover:text-cinematic-text"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[88%] px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? "bg-cinematic-bg text-cinematic-text"
                    : msg.isError
                      ? "border border-status-error/40 bg-red-50 text-status-error"
                      : "border border-line bg-surface-raised text-ink"
                }`}
              >
                <p>{msg.content}</p>
              </div>

              {!isUser && msg.products && msg.products.length > 0 && (
                <div className="w-full space-y-2">
                  {msg.products.map((product) => (
                    <ChatProductCard
                      key={product.id}
                      product={product}
                      onNavigate={onNavigateProduct}
                    />
                  ))}
                </div>
              )}

              {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {msg.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => onSelectSuggestion(suggestion)}
                      className="border border-line bg-surface-raised px-2.5 py-1 text-[10px] font-medium text-muted transition-colors hover:border-ink hover:text-ink"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}

      {isLoading && (
        <div
          role="status"
          className="inline-flex items-center gap-2 border border-line bg-surface-raised px-3.5 py-2 text-xs text-muted"
        >
          <Loader2 size={13} className="animate-spin text-ink" />
          <span>Checking live catalog...</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="border border-status-error/40 bg-red-50 px-3.5 py-2 text-[11px] text-status-error"
        >
          {error}
        </div>
      )}

      <div ref={endOfListRef} />
    </div>
  );
};
