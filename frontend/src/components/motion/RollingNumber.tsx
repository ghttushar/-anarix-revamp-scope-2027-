import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface Props {
  value: number | string;
  className?: string;
  /** Format a number before it rolls (e.g. toLocaleString). */
  format?: (n: number) => string;
}

/**
 * A number whose changed digits roll into place, like the "Saved 12 → 13" counter: going up rolls up, going down
 * rolls down. Unchanged digits stay still. Instant with reduced motion.
 */
export function RollingNumber({ value, className, format }: Props) {
  const reduce = useReducedMotion();
  const text = typeof value === "number" ? (format ? format(value) : value.toLocaleString()) : value;
  const prev = useRef<{ text: string; num: number }>({ text, num: typeof value === "number" ? value : 0 });
  const [dir, setDir] = useState(1);

  useEffect(() => {
    const n = typeof value === "number" ? value : parseFloat(String(value)) || 0;
    if (text !== prev.current.text) setDir(n >= prev.current.num ? 1 : -1);
    prev.current = { text, num: n };
  }, [text, value]);

  if (reduce) return <span className={cn("tabular-nums", className)}>{text}</span>;

  // align digits from the right, so "9 → 10" rolls the tens in and the ones over
  const chars = text.split("");
  return (
    <span className={cn("inline-flex tabular-nums", className)} aria-label={text}>
      {chars.map((ch, i) => {
        const key = `${chars.length - i}`;
        return (
          <span key={key} className="relative inline-block overflow-hidden" aria-hidden>
            <AnimatePresence initial={false} mode="popLayout" custom={dir}>
              <motion.span
                key={ch}
                className="inline-block"
                custom={dir}
                variants={{
                  enter: (d: number) => ({ y: d > 0 ? "100%" : "-100%", opacity: 0 }),
                  center: { y: "0%", opacity: 1 },
                  exit: (d: number) => ({ y: d > 0 ? "-100%" : "100%", opacity: 0 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}
