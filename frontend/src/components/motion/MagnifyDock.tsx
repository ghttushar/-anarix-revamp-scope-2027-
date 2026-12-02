import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * A magnify dock for a strip of icon buttons (the table toolbar's tools): the icon under the pointer swells; every
 * other tool stays at rest. One tool at a time, never an in-between state where two look half-highlighted. Only the
 * icon scales (the button, its badge and any text keep their size). The shared glide tooltip names the one you're on.
 * Pure style writes (no re-renders). Reduced motion: no magnification.
 */
export function MagnifyDock({ children, className, max = 1.42 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    let current: HTMLElement | null = null;
    const iconOf = (b: HTMLElement) => b.querySelector<HTMLElement>("[data-dock-icon]") ?? b.querySelector<HTMLElement>("svg");
    const set = (b: HTMLElement | null) => {
      if (b === current) return;
      if (current) {
        const i = iconOf(current);
        if (i) i.style.transform = "";
      }
      current = b;
      if (b) {
        const i = iconOf(b);
        if (i) {
          i.style.transformOrigin = "50% 60%";
          i.style.transition = "transform 90ms cubic-bezier(0.22, 1, 0.36, 1)";
          i.style.transform = `scale(${max})`;
        }
      }
    };
    const over = (e: PointerEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("button");
      set(b && el.contains(b) ? b : null);
    };
    const leave = () => set(null);
    el.addEventListener("pointerover", over);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerover", over);
      el.removeEventListener("pointerleave", leave);
      set(null);
    };
  }, [reduce, max]);

  return (
    <div ref={ref} className={cn("relative flex items-end", className)} data-magnify-dock>
      {children}
    </div>
  );
}
