import { useRef, useState } from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { useCurrency } from "@/contexts/CurrencyContext";
import { cn } from "@/lib/utils";

/** Mock budget limit until the real one comes from the account. */
export const BUDGET_LIMIT = 500;

/**
 * The editable daily budget cell. Over the limit the box turns red and shakes, and a small toast says so; the value is
 * not saved until it's back within the limit (leaving the cell restores the last saved amount).
 */
export function BudgetInput({ value, onCommit, limit = BUDGET_LIMIT, className }: { value: number; onCommit: (v: number) => void; limit?: number; className?: string }) {
  const [text, setText] = useState(String(value));
  const [over, setOver] = useState(false);
  const shake = useAnimationControls();
  const reduce = useReducedMotion();
  const { formatCurrency } = useCurrency();
  const warned = useRef(false);

  const flag = () => {
    if (!reduce) void shake.start({ x: [0, -6, 6, -4, 4, -2, 0], transition: { duration: 0.36 } });
    toast.error("The entered amount exceeds the limit", { id: "budget-limit", description: `Daily budget can be at most ${formatCurrency(limit)}.` });
  };

  const check = (next: string) => {
    const n = parseFloat(next);
    const bad = Number.isFinite(n) && n > limit;
    setOver(bad);
    if (bad && !warned.current) flag(); // once per time it goes over, not on every keystroke
    warned.current = bad;
  };

  const commit = () => {
    const n = parseFloat(text);
    if (!Number.isFinite(n) || n > limit) {
      // Not saved: put back the last saved amount.
      setText(String(value));
      setOver(false);
      warned.current = false;
      return;
    }
    if (n !== value) onCommit(n);
  };

  return (
    <motion.div animate={shake} className="inline-block">
      <Input
        type="number"
        inputMode="decimal"
        value={text}
        aria-invalid={over || undefined}
        data-shakes=""
        aria-label="Daily budget"
        title={over ? `At most ${formatCurrency(limit)}` : undefined}
        onChange={(e) => {
          setText(e.target.value);
          check(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (over) flag();
            else (e.target as HTMLInputElement).blur();
          }
          if (e.key === "Escape") {
            setText(String(value));
            setOver(false);
            warned.current = false;
          }
        }}
        onBlur={commit}
        onClick={(e) => e.stopPropagation()}
        className={cn("h-8 w-[100px] text-right text-xs", over && "border-destructive bg-destructive/[0.04] text-destructive focus-visible:border-destructive focus-visible:ring-destructive/30", className)}
      />
    </motion.div>
  );
}
