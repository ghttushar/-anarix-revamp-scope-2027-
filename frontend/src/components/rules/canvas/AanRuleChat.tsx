import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { AanMascot } from "@/components/aan/AanMascot";
import { AanOrb } from "@/components/aan/AanOrb";
import { cn } from "@/lib/utils";

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  /** A quiet system-ish line (e.g. "Noted — …" after a hand edit). */
  note?: boolean;
}

interface Props {
  messages: ChatMessage[];
  phase: "thinking" | "working" | null;
  followUps: string[];
  onSend: (text: string) => void;
}

/**
 * Aan, docked on the right of the rule canvas. A self-contained conversation (not the app-wide copilot) in the
 * same visual language: Aan's replies as plain text beside the mascot, the user's as tinted bubbles, a thinking →
 * working status while Aan prepares, follow-up chips, and a composer.
 */
export function AanRuleChat({ messages, phase, followUps, onSend }: Props) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, phase, followUps]);

  const send = (t = text) => {
    const v = t.trim();
    if (!v || phase) return;
    onSend(v);
    setText("");
    inputRef.current?.focus();
  };

  const mascotState = phase === "thinking" ? "thinking" : phase === "working" ? "working" : "idle";

  return (
    <aside className="flex h-full w-[26rem] shrink-0 flex-col border-l border-border bg-surface" data-aan-rule-chat>
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
        <AanMascot size={26} state={mascotState} interactive={false} />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">Aan</p>
          <p className="text-2xs text-muted-foreground">{phase === "thinking" ? "Thinking…" : phase === "working" ? "Building your rule…" : "Builds the rule as you talk"}</p>
        </div>
      </div>

      {/* Conversation */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <p className="k-msg-user max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm text-primary-foreground animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
                {m.text}
              </p>
            </div>
          ) : (
            <div key={m.id} className="flex gap-2.5 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
              <div className="mt-0.5 shrink-0">
                <AanMascot size={18} state="anchor" interactive={false} />
              </div>
              <p className={cn("k-msg-ai whitespace-pre-wrap text-sm leading-relaxed", m.note ? "text-muted-foreground" : "text-foreground")}>{m.text}</p>
            </div>
          )
        )}

        {phase && (
          <div className="flex items-center gap-2.5 animate-in fade-in-0 duration-200" aria-live="polite">
            <AanOrb mode={phase} size={22} />
            <p className="text-sm text-muted-foreground">{phase === "thinking" ? "Thinking…" : "Working…"}</p>
          </div>
        )}

        {!phase && followUps.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pl-7">
            {followUps.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => send(f)}
                className="rounded-full border border-border bg-card px-2.5 py-1 text-xs text-body transition-colors hover:border-primary/40 hover:bg-hover hover:text-foreground"
              >
                {f}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-border p-3">
        <div className="relative rounded-xl border border-control-border bg-card focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
          <textarea
            ref={inputRef}
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={phase ? "Aan is working…" : "Tell Aan what to change…"}
            aria-label="Message Aan"
            className="block w-full resize-none bg-transparent px-3 pb-9 pt-2.5 text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => send()}
            disabled={!text.trim() || !!phase}
            aria-label="Send"
            className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity disabled:opacity-35"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 px-1 text-2xs text-faint">Enter to send · Shift+Enter for a new line</p>
      </div>
    </aside>
  );
}
