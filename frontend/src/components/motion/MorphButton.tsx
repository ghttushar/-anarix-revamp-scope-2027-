import { forwardRef, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DONE_MS } from "@/lib/motion";

type Phase = "idle" | "working" | "done" | "error";

interface Props extends Omit<ComponentProps<typeof Button>, "onClick" | "children"> {
  /** Idle label, e.g. "Publish" / "Export" / "Save changes". */
  label: ReactNode;
  /** While the action runs, e.g. "Exporting". */
  workingLabel?: ReactNode;
  /** When it's done, e.g. "Exported". */
  doneLabel?: ReactNode;
  icon?: ReactNode;
  /**
   * The real operation. Return its promise: the button stays "working" until it resolves, shows "done ✓" only on
   * success, and on rejection shows "Try again" and toasts the error (the click can be retried).
   * Return (or resolve to) `false` when nothing ran, e.g. a field still needs fixing: the button just goes back.
   */
  onAction: () => unknown | Promise<unknown>;
  /** Shortest time the spinner shows so it doesn't flicker on very fast work (ms). Not a fake delay: done still waits for the promise. */
  minWorkMs?: number;
  /** Label after a failure (default "Try again"). */
  errorLabel?: ReactNode;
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
  { label, workingLabel, doneLabel, errorLabel = "Try again", icon, onAction, onDone, minWorkMs = 350, doneMs = DONE_MS, className, disabled, ...rest },
  ref,
) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const run = async () => {
    if (phase === "working" || phase === "done") return; // one press, one request
    const started = Date.now();
    let failed: unknown = null;
    let result: unknown;
    try {
      const running = onAction();
      if (running !== false) setPhase("working");
      result = await running;
    } catch (e) {
      failed = e ?? new Error("Something went wrong");
    }
    if (result === false) {
      if (alive.current) setPhase("idle");
      return;
    }
    const wait = Math.max(0, minWorkMs - (Date.now() - started));
    await new Promise((r) => setTimeout(r, reduce ? 0 : wait));
    if (!alive.current) return;
    if (failed) {
      setPhase("error");
      const msg = failed instanceof Error ? failed.message : String(failed);
      toast.error("That didn't go through", { description: `${msg} — nothing was changed. Try again.` });
      return;
    }
    setPhase("done");
    if (doneMs > 0) {
      await new Promise((r) => setTimeout(r, doneMs));
      if (alive.current) setPhase("idle");
    }
    onDone?.();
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
    ) : phase === "error" ? (
      <>
        <AlertCircle />
        {errorLabel}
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
      aria-busy={phase === "working" || undefined}
      className={cn("overflow-hidden", phase === "done" && "bg-success text-success-foreground hover:bg-success/90", phase === "error" && "bg-destructive text-destructive-foreground hover:bg-destructive/90", className)}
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
