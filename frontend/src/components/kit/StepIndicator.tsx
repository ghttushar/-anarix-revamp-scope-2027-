import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { ui } from "@/lib/motion";

/**
 * Where you are in a flow (§13): "Step 2 of 3 · Choose campaigns" with a thin progress line
 * (current / total × 100). Use it in flow headers; Back keeps everything entered.
 */
export function StepIndicator({ current, total, label, className }: { current: number; total: number; label?: string; className?: string }) {
  const reduce = useReducedMotion();
  const pct = Math.min(100, Math.max(0, (current / total) * 100));
  return (
    <div className={cn("flex min-w-[140px] flex-col gap-1", className)} data-step-indicator>
      <p className="text-2xs text-muted-foreground">
        <span className="font-medium text-foreground">
          Step {current} of {total}
        </span>
        {label && <span> · {label}</span>}
      </p>
      <div className="h-1 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current} aria-label={`Step ${current} of ${total}`}>
        <motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: `${pct}%` }} transition={reduce ? { duration: 0 } : ui(0.32)} />
      </div>
    </div>
  );
}
