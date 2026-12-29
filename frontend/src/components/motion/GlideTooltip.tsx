import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useSpecimen } from "@/components/design-system/specimen-context";

/**
 * One tooltip for a whole group of buttons that glides from button to button (like the "Move to trash" toolbar), rather
 * than a fresh tooltip fading in and out for each one. Buttons inside the group mark themselves with
 * `data-glide-tip="Label"` (and optionally `data-glide-hint`); `useInGlideGroup()` lets a button skip its own tooltip.
 */
const Ctx = createContext(false);
export const useInGlideGroup = () => useContext(Ctx);

interface Tip {
  label: string;
  hint?: string;
  x: number;
  top: number;
  bottom: number;
}

export function GlideTooltipGroup({ children, side = "bottom", className }: { children: ReactNode; side?: "top" | "bottom"; className?: string }) {
  const reduce = useReducedMotion();
  const specimen = useSpecimen();
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const hideTimer = useRef<number>();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const over = (e: Event) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-glide-tip]");
      if (!t || !el.contains(t)) return;
      window.clearTimeout(hideTimer.current);
      const r = t.getBoundingClientRect();
      setTip({ label: t.dataset.glideTip ?? "", hint: t.dataset.glideHint || undefined, x: r.left + r.width / 2, top: r.top, bottom: r.bottom });
    };
    const out = (e: PointerEvent) => {
      const next = e.relatedTarget as HTMLElement | null;
      if (next && el.contains(next) && next.closest("[data-glide-tip]")) return;
      hideTimer.current = window.setTimeout(() => setTip(null), 120);
    };
    const hide = () => setTip(null);
    el.addEventListener("pointerover", over);
    el.addEventListener("pointerout", out as EventListener);
    el.addEventListener("focusin", over);
    el.addEventListener("focusout", hide);
    el.addEventListener("pointerdown", hide);
    return () => {
      el.removeEventListener("pointerover", over);
      el.removeEventListener("pointerout", out as EventListener);
      el.removeEventListener("focusin", over);
      el.removeEventListener("focusout", hide);
      el.removeEventListener("pointerdown", hide);
      window.clearTimeout(hideTimer.current);
    };
  }, []);

  return (
    <Ctx.Provider value>
      <div ref={ref} className={className ?? "contents"}>
        {children}
      </div>
      {createPortal(
        <AnimatePresence>
          {tip && (
            <motion.div
              key="glide-tip"
              role="tooltip"
              className="pointer-events-none fixed left-0 top-0 z-[100]"
              initial={{ opacity: 0, x: tip.x, y: side === "bottom" ? tip.bottom + 8 : tip.top - 8 }}
              animate={{ opacity: 1, x: tip.x, y: side === "bottom" ? tip.bottom + 8 : tip.top - 8 }}
              exit={{ opacity: 0 }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38, opacity: { duration: 0.12 } }}
            >
              <div
                className="k-tooltip whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
                style={{ transform: `translate(-50%, ${side === "top" ? "-100%" : "0"})` }}
              >
                {/* One line, never scaled: the label, then the hint after a dot. */}
                <p>
                  <span className="font-medium">{tip.label}</span>
                  {tip.hint && <span className="text-muted-foreground"> · {tip.hint}</span>}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        specimen?.host ?? document.body
      )}
    </Ctx.Provider>
  );
}
