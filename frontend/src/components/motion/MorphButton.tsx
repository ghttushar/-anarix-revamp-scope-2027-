import { forwardRef, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Phase = "idle" | "working" | "done";

interface Props extends Omit<ComponentProps<typeof Button>, "onClick" | "children"> {
  /** Idle label, e.g. "Publish" / "Export" / "Save changes". */
  label: ReactNode;
  /** While the action runs, e.g. "Exporting". */
  workingLabel?: ReactNode;
  /** When it's done, e.g. "Exported". */
  doneLabel?: ReactNode;
  icon?: ReactNode;
  /** The action. A returned promise keeps the button working until it settles. */
  onAction: () => unknown | Promise<unknown>;
  /** Shortest time the working state shows, so it reads (ms). */
  minWorkMs?: number;
  /** How long "done ✓" stays before the button returns to idle (ms). Set 0 to stay done. */
  doneMs?: number;
  /** Runs once "done ✓" has shown (e.g. leave edit mode, navigate away). */
  onDone?: () => void;
}

/**
 * One button that tells the whole story: Publish → Publishing ↻ → Published ✓ (then back). Its width springs between
 * the labels and the labels slide in and out, so nothing jumps. Instant with reduced motion.
 */
export const MorphButton = forwardRef<HTMLButtonElement, Props>(function MorphButton(
  { label, workingLabel, doneLabel, icon, onAction, onDone, minWorkMs = 900, doneMs = 1500, className, disabled, ...rest },
  ref,
) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const run = async () => {
    if (phase !== "idle") return;
    setPhase("working");
    const started = Date.now();
    try {
      await onAction();
    } finally {
      const wait = Math.max(0, minWorkMs - (Date.now() - started));
      await new Promise((r) => setTimeout(r, reduce ? 0 : wait));
      if (!alive.current) return;
      setPhase("done");
      if (doneMs > 0) {
        await new Promise((r) => setTimeout(r, doneMs));
        if (alive.current) setPhase("idle");
      }
      onDone?.();
    }
  };

  const content =
    phase === "working" ? (
      <>
        <Loader2 className="animate-spin" />
        {workingLabel ?? label}
      </>
    ) : phase === "done" ? (
      <>
        <motion.span initial={reduce ? false : { scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 520, damping: 18 }} className="inline-flex">
          <Check />
        </motion.span>
        {doneLabel ?? label}
      </>
    ) : (
      <>
        {icon}
        {label}
      </>
    );

  return (
    <Button
      ref={ref}
      {...rest}
      asChild={false}
      disabled={disabled || phase === "working"}
      aria-live="polite"
      data-phase={phase}
      onClick={run}
      className={cn("overflow-hidden", phase === "done" && "bg-success text-success-foreground hover:bg-success/90", className)}
    >
      <motion.span layout={!reduce} className="inline-flex items-center gap-1.5" transition={{ type: "spring", stiffness: 420, damping: 32 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={phase}
            className="inline-flex items-center gap-1.5 [&_svg]:size-3.5"
            initial={reduce ? false : { y: 10, opacity: 0, filter: "blur(2px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={reduce ? undefined : { y: -10, opacity: 0, filter: "blur(2px)" }}
            transition={{ type: "spring", stiffness: 480, damping: 34 }}
          >
            {content}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </Button>
  );
});
