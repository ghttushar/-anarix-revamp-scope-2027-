import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * A magnify dock for a strip of icon buttons (the table toolbar's tools): the button under the pointer swells and its
 * neighbours ease up with it, pushing the others aside, like a desktop dock. The shared glide tooltip names the one
 * you're on. Pure style writes (no re-renders); natural positions are measured on entry so the swelling never feeds
 * back into itself. Reduced motion: no magnification.
 */
export function MagnifyDock({ children, className, max = 1.42, range = 96 }: { children: ReactNode; className?: string; max?: number; range?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    let items: { b: HTMLElement; c: number; w: number }[] = [];
    const reset = () => {
      for (const { b } of items) {
        b.style.transform = "";
        b.style.marginLeft = "";
        b.style.marginRight = "";
        b.style.zIndex = "";
      }
    };
    const measure = () => {
      // the tools themselves, not buttons inside open menus (those are portalled anyway)
      const bs = Array.from(el.querySelectorAll<HTMLElement>("button")).filter((b) => b.offsetParent !== null);
      for (const b of bs) {
        b.style.transformOrigin = "50% 100%";
        b.style.transition = "transform 80ms cubic-bezier(0.22, 1, 0.36, 1), margin 80ms cubic-bezier(0.22, 1, 0.36, 1), background-color 120ms, color 120ms";
      }
      const right = el.getBoundingClientRect().right;
      // centres relative to the strip's right edge: the strip sits at the right of the toolbar, so as tools swell it
      // grows leftwards and that edge is the one point that stays put
      items = bs.map((b) => {
        const r = b.getBoundingClientRect();
        return { b, c: r.left + r.width / 2 - right, w: r.width };
      });
    };
    const scaleAt = (p: number, c: number) => {
      const d = Math.abs(p - c);
      return d >= range ? 1 : 1 + (max - 1) * (0.5 + 0.5 * Math.cos((Math.PI * d) / range));
    };
    const move = (e: PointerEvent) => {
      if (!items.length) measure();
      const right = el.getBoundingClientRect().right;
      // The strip grows leftwards from its fixed right edge, so a point p of the resting strip shows up at
      // p − (growth of everything right of p). Solve for the p that lands under the cursor (converges in a few steps),
      // so the tool you're actually on is the biggest one.
      const x = e.clientX - right;
      let p = x;
      for (let k = 0; k < 5; k++) {
        let grow = 0;
        for (const { c, w } of items) {
          const g = (scaleAt(p, c) - 1) * w;
          if (c - w / 2 >= p) grow += g;
          else if (c + w / 2 > p) grow += g * ((c + w / 2 - p) / w);
        }
        p = x + grow;
      }
      for (const { b, c, w } of items) {
        const s = scaleAt(p, c);
        b.style.transform = s === 1 ? "" : `scale(${s.toFixed(3)})`;
        const m = s === 1 ? "" : `${(((s - 1) * w) / 2).toFixed(1)}px`;
        b.style.marginLeft = m;
        b.style.marginRight = m;
        b.style.zIndex = s > 1.2 ? "2" : "";
      }
    };
    const enter = () => measure();
    const leave = () => {
      reset();
      items = [];
    };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      reset();
    };
  }, [reduce, max, range]);

  return (
    <div ref={ref} className={cn("relative flex items-end", className)} data-magnify-dock>
      {children}
    </div>
  );
}
