import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Props {
  /** What it does, e.g. "Delete" / "Remove (3)" / "Save changes". */
  children: ReactNode;
  /** Runs once the hold completes. May return a promise: a save shows "Saving…" until it settles. */
  onConfirm: () => unknown;
  holdMs?: number;
  disabled?: boolean;
  className?: string;
  /**
   * "danger" (default): hold to delete / archive / remove / disconnect — a red outline that fills, then bursts.
   * "primary": hold to save — the normal solid primary button with a small ring beside the label that fills.
   * "quiet": hold to save something you can still change, like a draft — an outline button with the same ring.
   */
  tone?: "danger" | "primary" | "quiet";
  /** "button" (default) or "icon" (icon-only, danger only). */
  variant?: "button" | "icon";
  /** Matches Button sizes. Danger defaults to h-7, primary to "sm". */
  size?: "xs" | "sm" | "default";
  /** Primary only: label while the save runs / right after it lands. */
  workingLabel?: ReactNode;
  doneLabel?: ReactNode;
  /** Tooltip; defaults to "Hold to save" / "Hold to confirm". */
  hint?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

const SIZE = {
  xs: "h-[var(--k-control-h)] px-3 text-xs",
  sm: "h-9 px-3 text-sm",
  default: "h-10 px-4 text-sm",
} as const;

/**
 * The one hold-to-confirm button. Press and keep holding (or hold Enter / Space): the progress fills, and when it's full
 * the action runs. Let go early and it drains back — nothing happens.
 * - Delete / Archive / Remove / Disconnect of saved things: `tone="danger"` (red outline that fills, then bursts).
 * - Save: `tone="primary"` (solid primary button; a ring beside the label fills).
 * - Save draft (not a final action): `tone="quiet"` (outline button, same ring).
 */
export function HoldButton({
  children,
  onConfirm,
  holdMs = 900,
  disabled,
  className,
  tone = "danger",
  variant = "button",
  size,
  workingLabel = "Saving…",
  doneLabel = "Saved",
  hint,
  ...rest
}: Props) {
  const reduce = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [burst, setBurst] = useState(0);
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const raf = useRef(0);
  const start = useRef(0);
  const holding = useRef(false);
  const alive = useRef(true);
  // primary and quiet are both saves (ring + Saving… / Saved); only their look differs
  const primary = tone !== "danger";

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const stop = () => {
    holding.current = false;
    cancelAnimationFrame(raf.current);
    const from = progress;
    const t0 = performance.now();
    const drain = (now: number) => {
      const p = Math.max(0, from - (now - t0) / 250);
      setProgress(p);
      if (p > 0) raf.current = requestAnimationFrame(drain);
    };
    raf.current = requestAnimationFrame(drain);
  };

  const fire = async () => {
    if (!primary) {
      setBurst((b) => b + 1);
      window.setTimeout(() => {
        setProgress(0);
        void onConfirm();
      }, reduce ? 0 : 260);
      return;
    }
    const result = onConfirm();
    if (result && typeof (result as Promise<unknown>).then === "function") {
      setPhase("working");
      try {
        await result;
      } catch {
        if (alive.current) {
          setPhase("idle");
          setProgress(0);
        }
        return;
      }
    }
    if (!alive.current) return;
    setPhase("done");
    window.setTimeout(() => {
      if (!alive.current) return;
      setPhase("idle");
      setProgress(0);
    }, 900);
  };

  const begin = () => {
    if (disabled || holding.current || phase !== "idle") return;
    holding.current = true;
    cancelAnimationFrame(raf.current);
    start.current = performance.now() - progress * holdMs;
    const tick = (now: number) => {
      if (!holding.current) return;
      const p = Math.min(1, (now - start.current) / holdMs);
      setProgress(p);
      if (p >= 1) {
        holding.current = false;
        void fire();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const ringC = 2 * Math.PI * 7;
  const label = phase === "working" ? workingLabel : phase === "done" ? doneLabel : children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={rest["aria-label"]}
          aria-describedby={rest["aria-describedby"]}
          aria-busy={phase === "working" || undefined}
          onPointerDown={begin}
          onPointerUp={() => holding.current && stop()}
          onPointerLeave={() => holding.current && stop()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
              e.preventDefault();
              begin();
            }
          }}
          onKeyUp={(e) => (e.key === "Enter" || e.key === " ") && holding.current && stop()}
          className={cn(
            "relative isolate inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45",
            primary
              ? cn(
                  tone === "quiet" ? "border border-control-border bg-card text-foreground hover:bg-hover" : "k-primary bg-primary text-primary-foreground hover:brightness-95",
                  SIZE[size ?? "sm"],
                )
              : cn(
                  "overflow-visible text-destructive",
                  variant === "icon" ? "h-7 w-7 hover:bg-destructive/10" : cn("border border-destructive/30 hover:bg-destructive/5", size ? SIZE[size] : "h-7 px-2.5"),
                  "text-xs",
                  progress > 0 && "text-destructive-foreground",
                ),
            className,
          )}
          data-hold-button={tone}
        >
          {!primary && (
            <>
              <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
                <span className="block h-full bg-destructive" style={{ width: `${progress * 100}%` }} />
              </span>
              <AnimatePresence>
                {burst > 0 &&
                  !reduce &&
                  Array.from({ length: 8 }).map((_, i) => {
                    const a = (i / 8) * Math.PI * 2;
                    return (
                      <motion.span
                        key={`${burst}-${i}`}
                        aria-hidden
                        className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-destructive"
                        initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                        animate={{ x: Math.cos(a) * 26, y: Math.sin(a) * 18, opacity: 0, scale: 0.4 }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                        onAnimationComplete={() => i === 7 && setBurst(0)}
                      />
                    );
                  })}
              </AnimatePresence>
            </>
          )}
          {primary && (
            <svg aria-hidden viewBox="0 0 18 18" className={cn("h-4 w-4 shrink-0 -rotate-90", phase === "working" && "animate-spin")}>
              <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth="2" />
              <circle
                cx="9"
                cy="9"
                r="7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={phase === "working" ? ringC * 0.7 : phase === "done" ? 0 : ringC * (1 - progress)}
              />
            </svg>
          )}
          <span className={cn("relative inline-flex items-center gap-1.5 [&_svg]:size-3.5", !primary && progress > 0.5 && "text-destructive-foreground")}>{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        {hint ?? (primary ? "Hold to save" : "Hold to confirm")}
      </TooltipContent>
    </Tooltip>
  );
}
