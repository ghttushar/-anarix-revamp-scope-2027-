import { useCallback, useEffect, useRef } from "react";
import { Info } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { ui } from "@/lib/motion";

/**
 * A closed door needs a sign (§8). Put this next to a disabled button and give the button
 * `aria-describedby={id}`. It says what's missing; it disappears the moment the requirement is met (the button wakes).
 * Pair with `useRequirementFocus` to point at the field that's blocking.
 */
export function DisabledReason({ id, reason, onPoint, className }: { id: string; reason?: string | null; onPoint?: () => void; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {reason ? (
        <motion.p
          key="reason"
          id={id}
          role="status"
          initial={reduce ? false : { opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -3 }}
          transition={ui(0.16)}
          className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)}
        >
          <Info className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
          {onPoint ? (
            <button type="button" onClick={onPoint} className="text-left underline decoration-dotted underline-offset-2 hover:text-foreground">
              {reason}
            </button>
          ) : (
            reason
          )}
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Point at a missing requirement: scrolls it into view, focuses it, and rings it (.k-needs) for a moment.
 * `point(el | selector)`.
 */
export function useRequirementFocus() {
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return useCallback((target: HTMLElement | string | null | undefined) => {
    const el = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const focusable = el.matches("input,select,textarea,button,[tabindex]") ? el : el.querySelector<HTMLElement>("input,select,textarea,button,[tabindex]");
    focusable?.focus({ preventScroll: true });
    el.classList.add("k-needs");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => el.classList.remove("k-needs"), 1800);
  }, []);
}
