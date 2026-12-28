import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Props {
  /** What it does, e.g. "Delete" / "Remove (3)". */
  children: ReactNode;
  /** Runs once the hold completes. */
  onConfirm: () => unknown;
  holdMs?: number;
  disabled?: boolean;
  className?: string;
  /** "button" (default) or "icon" (icon-only). */
  variant?: "button" | "icon";
  /** Matches Button sizes; defaults to h-7. */
  size?: "xs" | "sm" | "default";
  /** Tooltip; defaults to "Hold to confirm". */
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
 * The one hold-to-confirm button, for Delete / Archive / Remove / Disconnect of saved things.
 * Press and keep holding (or hold Enter / Space): the progress fills, and when it's full the action runs. Let go early and it drains back — nothing happens.
 * Saving is never a hold: use SaveButton, one click.
 */
export function HoldButton({
  children,
  onConfirm,
  holdMs = 900,
  disabled,
  className,
  variant = "button",
  size,
  hint,
  ...rest
}: Props) {
  const reduce = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [burst, setBurst] = useState(0);
  const raf = useRef(0);
  const start = useRef(0);
  const holding = useRef(false);

  useEffect(() => {
    return () => cancelAnimationFrame(raf.current);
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

  const fire = () => {
    setBurst((b) => b + 1);
    window.setTimeout(() => {
      setProgress(0);
      void onConfirm();
    }, reduce ? 0 : 260);
  };

  const begin = () => {
    if (disabled || holding.current) return;
    holding.current = true;
    cancelAnimationFrame(raf.current);
    start.current = performance.now() - progress * holdMs;
    const tick = (now: number) => {
      if (!holding.current) return;
      const p = Math.min(1, (now - start.current) / holdMs);
      setProgress(p);
      if (p >= 1) {
        holding.current = false;
        fire();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={rest["aria-label"]}
          aria-describedby={rest["aria-describedby"]}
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
            "overflow-visible text-destructive",
            variant === "icon" ? "h-7 w-7 hover:bg-destructive/10" : cn("border border-destructive/30 hover:bg-destructive/5", size ? SIZE[size] : "h-7 px-2.5"),
            "text-xs",
            progress > 0 && "text-destructive-foreground",
            className,
          )}
          data-hold-button
        >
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
          <span className={cn("relative inline-flex items-center gap-1.5 [&_svg]:size-3.5", progress > 0.5 && "text-destructive-foreground")}>{children}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        {hint ?? "Hold to confirm"}
      </TooltipContent>
    </Tooltip>
  );
}
