import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Props {
  /** What it does, e.g. "Delete" / "Remove (3)". */
  children: ReactNode;
  onConfirm: () => void;
  holdMs?: number;
  disabled?: boolean;
  className?: string;
  /** "button": a small outlined button (default); "icon": an icon-only button. */
  variant?: "button" | "icon";
  "aria-label"?: string;
}

/**
 * Hold to delete: press and keep holding — a red fill sweeps across the button; when it's full the button bursts into
 * a few particles and the action runs. Let go early and it drains back. Works with the keyboard too (hold Enter/Space).
 * With reduced motion a single press asks nothing more and simply acts after the hold.
 */
export function HoldButton({ children, onConfirm, holdMs = 900, disabled, className, variant = "button", ...rest }: Props) {
  const reduce = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [burst, setBurst] = useState(0);
  const raf = useRef(0);
  const start = useRef(0);
  const holding = useRef(false);

  const stop = () => {
    holding.current = false;
    cancelAnimationFrame(raf.current);
    // drain back
    const from = progress;
    const t0 = performance.now();
    const drain = (now: number) => {
      const p = Math.max(0, from - (now - t0) / 250);
      setProgress(p);
      if (p > 0) raf.current = requestAnimationFrame(drain);
    };
    raf.current = requestAnimationFrame(drain);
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
        setBurst((b) => b + 1);
        window.setTimeout(() => {
          setProgress(0);
          onConfirm();
        }, reduce ? 0 : 260);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={rest["aria-label"]}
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
            "relative isolate inline-flex select-none items-center justify-center gap-1.5 overflow-visible rounded-md text-xs font-medium text-destructive transition-colors disabled:pointer-events-none disabled:opacity-45",
            variant === "icon" ? "h-7 w-7 hover:bg-destructive/10" : "h-7 border border-destructive/30 px-2.5 hover:bg-destructive/5",
            progress > 0 && "text-destructive-foreground",
            className
          )}
          data-hold-button
        >
          {/* the fill */}
          <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
            <span className="block h-full bg-destructive" style={{ width: `${progress * 100}%` }} />
          </span>
          {/* the burst */}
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
      <TooltipContent side="top" className="text-xs">Hold to confirm</TooltipContent>
    </Tooltip>
  );
}
