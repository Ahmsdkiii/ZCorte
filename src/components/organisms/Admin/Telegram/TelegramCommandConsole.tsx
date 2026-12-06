import type { FC, FormEvent, RefObject } from "react";
import { Bot, Loader2, Send, Terminal, Trash2 } from "lucide-react";
import type { TelegramMessageDTO } from "@/models/types/telegram";
import { QUICK_COMMANDS } from "@/hooks/useTelegramSimulatorViewModel";

interface TelegramCommandConsoleProps {
  messages: TelegramMessageDTO[];
  commandInput: string;
  setCommandInput: (value: string) => void;
  isRunning: boolean;
  onExecute: (cmd?: string) => void;
  onClear: () => void;
  consoleEndRef: RefObject<HTMLDivElement | null>;
}

export const TelegramCommandConsole: FC<TelegramCommandConsoleProps> = ({
  messages,
  commandInput,
  setCommandInput,
  isRunning,
  onExecute,
  onClear,
  consoleEndRef,
}) => {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onExecute();
  };

  return (
    <section
      aria-labelledby="telegram-console-heading"
      className="flex h-[680px] flex-col border border-line bg-surface-raised"
    >
      {/* CONSOLE HEADER */}
      <div className="flex items-center justify-between border-b border-cinematic-border bg-cinematic-bg px-5 py-4 text-cinematic-text">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center border border-cinematic-border bg-cinematic-raised">
            <Bot size={17} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="telegram-console-heading"
                className="font-display text-sm font-bold tracking-tight uppercase"
              >
                @ZCorteOwnerBot
              </h2>
              <span className="border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[8px] font-bold tracking-widest uppercase text-emerald-300">
                R0 SIMULATOR · READ-ONLY
              </span>
            </div>
            <p className="text-[11px] text-cinematic-muted/80">
              Live PostgreSQL monitoring commands · Audited to AuditLog(SIMULATOR)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClear}
          aria-label="Clear simulator console"
          title="Clear console"
          className="flex h-8 w-8 items-center justify-center text-cinematic-muted transition-colors hover:text-cinematic-text"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {/* QUICK COMMAND CHIPS */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface px-4 py-3">
        <span className="mr-1 inline-flex items-center gap-1 text-[9px] font-bold tracking-widest uppercase text-muted">
          <Terminal size={11} />
          <span>Quick Run:</span>
        </span>
        {QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            disabled={isRunning}
            onClick={() => onExecute(cmd)}
            className="border border-control bg-surface-raised px-2.5 py-1 font-mono text-[10px] font-semibold text-ink transition-colors hover:border-ink hover:bg-cinematic-bg hover:text-cinematic-text disabled:opacity-50"
          >
            {cmd}
          </button>
        ))}
      </div>

      {/* CHAT TRANSCRIPT */}
      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label="Telegram simulator command output"
        className="flex-1 space-y-3.5 overflow-y-auto bg-surface/60 p-4 sm:p-5"
      >
        {messages.map((msg) => {
          const isOwner = msg.sender === "owner";
          return (
            <div key={msg.id} className={`flex flex-col ${isOwner ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[92%] px-4 py-3 text-xs ${
                  isOwner
                    ? "bg-cinematic-bg font-mono font-semibold text-cinematic-text"
                    : "border border-line bg-surface-raised text-ink"
                }`}
              >
                <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed">
                  {msg.text}
                </pre>
              </div>
              <span className="mt-1 text-[9px] tabular-nums text-muted">
                {new Date(msg.createdAt).toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          );
        })}

        {isRunning && (
          <div
            role="status"
            className="inline-flex items-center gap-2 border border-line bg-surface-raised px-3.5 py-2 text-xs text-muted"
          >
            <Loader2 size={13} className="animate-spin text-ink" />
            <span>Querying PostgreSQL...</span>
          </div>
        )}

        <div ref={consoleEndRef} />
      </div>

      {/* COMMAND INPUT BAR */}
      <form onSubmit={handleSubmit} className="border-t border-line bg-surface-raised p-3 sm:p-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            disabled={isRunning}
            aria-label="Enter Telegram monitoring command"
            placeholder="Type a command, e.g. /summary or /order ZCT-2611-0002..."
            className="min-h-11 flex-1 border border-control bg-surface px-3 py-2 font-mono text-xs text-ink placeholder:text-muted/80 focus:border-ink focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isRunning || !commandInput.trim()}
            className="inline-flex h-11 items-center gap-2 border border-button bg-button px-4 text-[10px] font-semibold tracking-[0.14em] uppercase text-button-text hover:bg-button-hover disabled:opacity-40"
          >
            <Send size={13} />
            <span className="hidden sm:inline">Run</span>
          </button>
        </div>
      </form>
    </section>
  );
};
