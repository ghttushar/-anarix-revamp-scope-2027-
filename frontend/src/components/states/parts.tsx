import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { EASE } from "@/lib/motion";
import { DotCanvas, type FieldMode, type FieldTone } from "./DotCanvas";

/**
 * Shared parts of the mock-state family (sync, plan expired, maintenance, loading, empty).
 * The signature texture is the live dot field (DotCanvas), with an optional scan line.
 */

export type DotTone = FieldTone;

/** The key word of a headline, in soft gradient ink. */
export function Ink({ children }: { children: ReactNode }) {
  return <span className="bg-gradient-to-br from-primary via-primary to-primary/45 bg-clip-text text-transparent">{children}</span>;
}

export function StatePill({ children, tone = "primary" }: { children: ReactNode; tone?: "primary" | "coral" | "muted" }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/90 px-3 py-1 text-2xs font-medium text-muted-foreground shadow-sm backdrop-blur">
      <span className="relative flex h-1.5 w-1.5">
        <span
          className={cn(
            "absolute inline-flex h-full w-full animate-ping rounded-full opacity-60",
            tone === "coral" ? "bg-highlight" : tone === "muted" ? "bg-muted-foreground" : "bg-primary",
          )}
        />
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", tone === "coral" ? "bg-highlight" : tone === "muted" ? "bg-muted-foreground" : "bg-primary")} />
      </span>
      <span className="tabular-nums">{children}</span>
    </span>
  );
}

/** One quirky status line at a time, rotating. */
export function StatusTicker({ lines, every = 2600, className }: { lines: string[]; every?: number; className?: string }) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => (n + 1) % lines.length), every);
    return () => window.clearInterval(id);
  }, [lines.length, every]);
  return (
    <div className={cn("relative h-5 overflow-hidden text-xs text-muted-foreground", className)} aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={i}
          className="absolute inset-x-0 text-center"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: EASE }}
        >
          {lines[i]}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

/**
 * The stage every full state uses: dot field behind, pill on top, a hero slot (Aan acting the state), headline, body,
 * actions and a footnote. `takeover` fills the content area; `card` floats as a card (maintenance, over a dimmed page).
 */
export function StateStage({
  variant = "takeover",
  pill,
  hero,
  title,
  body,
  children,
  actions,
  footnote,
  dots = "primary",
  field = "wave",
  scan = false,
  className,
  compact = false,
  below,
}: {
  variant?: "takeover" | "card";
  pill: ReactNode;
  hero: ReactNode;
  title: ReactNode;
  body: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  footnote?: ReactNode;
  dots?: DotTone;
  field?: FieldMode;
  scan?: boolean;
  /** Extra scenery drawn behind the content (a moon, sparks…). */
  below?: ReactNode;
  className?: string;
  /** Tighter spacing, for the floating maintenance card. */
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const enter = (i: number) =>
    reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 } } : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.42, delay: 0.06 * i, ease: EASE } };
  return (
    <div
      className={cn(
        "relative isolate flex flex-col items-center justify-center overflow-hidden text-center",
        variant === "takeover" ? "min-h-full w-full rounded-2xl border border-border bg-card px-6 py-12" : cn("w-full max-w-[520px] rounded-2xl border border-border bg-card/95 px-6 shadow-2xl backdrop-blur-md", compact ? "py-5" : "py-8"),
        className,
      )}
    >
      <DotCanvas mode={field} tone={dots} className="-z-10" />
      {scan && <span aria-hidden className="st-scan -z-10" />}
      <div aria-hidden className="st-glow -z-10" />
      <div aria-hidden className="st-vignette -z-10" />
      {below}
      <motion.div {...enter(0)}>{typeof pill === "string" ? <StatePill>{pill}</StatePill> : pill}</motion.div>
      <motion.div {...enter(1)} className={cn("flex items-center justify-center", compact ? "my-3" : "my-6")}>{hero}</motion.div>
      <motion.h2 {...enter(2)} className={cn("max-w-xl text-balance font-heading font-semibold tracking-tight text-foreground", variant === "takeover" ? "text-3xl leading-tight" : "text-2xl")}>{title}</motion.h2>
      <motion.p {...enter(3)} className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">{body}</motion.p>
      {children && <motion.div {...enter(4)} className={cn("w-full flex flex-col items-center", compact ? "mt-3" : "mt-5")}>{children}</motion.div>}
      {actions && <motion.div {...enter(5)} className="mt-6 flex flex-wrap items-center justify-center gap-2">{actions}</motion.div>}
      {footnote && <motion.p {...enter(6)} className="mt-3 text-2xs text-muted-foreground">{footnote}</motion.p>}
    </div>
  );
}
