import { useCallback, useEffect, useId, useRef, type ReactNode } from "react";
import { Info } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ui } from "@/lib/motion";

/**
 * A closed door needs a sign (§8), shown on the door itself. Wrap a disabled button in `WithReason` and put a
 * `ReasonMark` inside its label: the button stays disabled with an info mark, and hovering or focusing it says what's
 * missing. Once the reason clears, the mark leaves and the button wakes.
 *
 *   <WithReason reason={why}>
 *     <Button disabled={!!why}><ReasonMark show={!!why} />Generate</Button>
 *   </WithReason>
 */
export function WithReason({ reason, children, side = "top", className, onPoint }: {
  reason?: string | null;
  /** Clicking the disabled button points at the field that is blocking it (useRequirementFocus). */
  onPoint?: () => void;
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  className?: string;
}) {
  const id = useId();
  // The wrapper is always there, so the button never remounts when the reason comes or goes.
  return (
    <Tooltip delayDuration={150} open={reason ? undefined : false}>
      <TooltipTrigger asChild>
        {/* A disabled button gets no pointer events, so the wrapper carries the hover and the focus. */}
        <span
          tabIndex={reason ? 0 : undefined}
          aria-describedby={reason ? id : undefined}
          onClick={reason ? onPoint : undefined}
          onKeyDown={reason && onPoint ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPoint(); } } : undefined}
          className={cn("inline-flex rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring [&>:disabled]:pointer-events-none", reason && "cursor-not-allowed", className)}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent id={id} side={side} className="max-w-[260px] text-xs">
        {reason}
      </TooltipContent>
    </Tooltip>
  );
}

/** The info mark inside a disabled button's label. It animates away when the button is enabled. */
export function ReasonMark({ show, className }: { show: boolean; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.span
          key="mark"
          aria-hidden
          initial={reduce ? false : { opacity: 0, width: 0, marginRight: 0 }}
          animate={{ opacity: 1, width: 14, marginRight: 6 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, width: 0, marginRight: 0 }}
          transition={ui(0.18)}
          className={cn("inline-flex shrink-0 items-center overflow-hidden", className)}
        >
          <Info className="h-3.5 w-3.5 shrink-0" />
        </motion.span>
      )}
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
