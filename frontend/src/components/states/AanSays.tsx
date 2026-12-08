import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AanMascot } from "@/components/aan/AanMascot";
import { AanWord } from "@/components/aan/AanWord";
import { cn } from "@/lib/utils";
import { EASE } from "@/lib/motion";

/** Types `text` out a character at a time; returns what's shown so far and whether it's done. */
export function useTypewriter(text: string, { speed = 22, delay = 0, enabled = true } = {}) {
  const reduce = useReducedMotion();
  const instant = reduce || !enabled;
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) { setN(text.length); return; }
    setN(0);
    let i = 0;
    let id = 0;
    const lead = window.setTimeout(() => {
      id = window.setInterval(() => {
        i += 1;
        setN(i);
        if (i >= text.length) window.clearInterval(id);
      }, speed);
    }, delay);
    return () => { window.clearTimeout(lead); window.clearInterval(id); };
  }, [text, speed, delay, instant]);
  return { shown: text.slice(0, n), done: n >= text.length };
}

/**
 * How Aan speaks in every mock state: a small mascot and a chat bubble whose text types itself out with a caret.
 * `actions` fade in once the text has finished typing.
 */
export function AanSays({
  text,
  actions,
  typing = true,
  delay = 0,
  size = "md",
  mascot = "idle",
  className,
  onDone,
}: {
  text: string;
  actions?: ReactNode;
  typing?: boolean;
  delay?: number;
  size?: "sm" | "md";
  mascot?: "idle" | "speaking" | "listening";
  className?: string;
  onDone?: () => void;
}) {
  const reduce = useReducedMotion();
  const { shown, done } = useTypewriter(text, { delay, enabled: typing });
  useEffect(() => { if (done) onDone?.(); }, [done, onDone]);
  const sm = size === "sm";
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: EASE }}
      className={cn("flex items-end gap-2 text-left", className)}
    >
      <span className="shrink-0 pb-0.5">
        <AanMascot state={mascot} size={sm ? 26 : 32} />
      </span>
      <div
        className={cn(
          "relative min-w-0 rounded-2xl rounded-bl-md border border-border bg-card/95 shadow-[0_8px_24px_-14px_hsl(var(--foreground)/0.35)] backdrop-blur",
          sm ? "px-2.5 py-1.5" : "px-3.5 py-2.5",
        )}
      >
        <p className={cn("mb-0.5 font-medium text-highlight", sm ? "text-[10px]" : "text-2xs")}>
          <AanWord />
        </p>
        <p className={cn("text-foreground", sm ? "text-2xs" : "text-sm leading-relaxed")} aria-live="polite">
          {/* reserve the final size so the bubble doesn't grow while typing */}
          <span className="relative block">
            <span className="invisible" aria-hidden>{text}</span>
            <span className="absolute inset-0">
              {shown}
              {!done && <span aria-hidden className="st-caret ml-px inline-block h-[1em] w-[2px] translate-y-[2px] rounded-full bg-primary" />}
            </span>
          </span>
        </p>
        {actions && (
          <motion.div
            initial={false}
            animate={done ? { opacity: 1, height: "auto", marginTop: sm ? 6 : 10 } : { opacity: 0, height: 0, marginTop: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="flex flex-wrap items-center gap-1.5 overflow-hidden"
            {...(!done ? ({ inert: "" } as object) : {})}
          >
            {actions}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
