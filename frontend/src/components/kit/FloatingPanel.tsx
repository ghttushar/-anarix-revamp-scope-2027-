import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { GripHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSpecimen } from "@/components/design-system/specimen-context";
import { NotchFrame, NOTCH_POPUP, NOTCH_DISC_CLASS, notchDisc } from "@/components/kit/NotchFrame";
import { OPEN, ui } from "@/lib/motion";

/*
  In-screen popups (more info, details, breakdowns). App rule:
  - Only Ann and Notifications slide in from the side.
  - Edits / creates open ABOVE the screen: a Dialog over a blurred page, only the dialog is usable.
  - Info / "More" opens IN the screen: this panel floats beside what was clicked, nothing is blurred and the rest of
    the page keeps working (scroll, sort, open another row's More, which swaps the content in place).
  It opens next to the last thing the user clicked, can be dragged by its header, and closes on ✕ or Esc.
*/

// The last click anywhere: where an in-screen popup should open.
let lastAnchor: DOMRect | null = null;
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("button, a, [role=button], td, tr") ?? e.target : null;
      if (el && !el.closest("[data-floating-panel]")) lastAnchor = el.getBoundingClientRect();
    },
    true,
  );
}

const GAP = 8;
const EDGE = 16;

function place(anchor: DOMRect | null, w: number, h: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!anchor) return { left: Math.max(EDGE, (vw - w) / 2), top: Math.max(EDGE, (vh - h) / 2) };
  // Beside the anchor: to its left when there's room (tables put "More" on the right), else to its right.
  let left = anchor.left - w - GAP;
  if (left < EDGE) left = anchor.right + GAP;
  if (left + w > vw - EDGE) left = Math.max(EDGE, Math.min(anchor.left, vw - w - EDGE));
  // Level with the anchor's row, kept on screen.
  const top = Math.min(Math.max(EDGE, anchor.top - 12), Math.max(EDGE, vh - h - EDGE));
  return { left, top };
}

export interface FloatingPanelProps {
  /** Header: a picture / title / subtitle, or anything. */
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  /** Header buttons before the grip and close (e.g. Expand all). */
  actions?: ReactNode;
  onClose: () => void;
  /** Changing it re-opens the panel beside the newest click (another row's More). */
  anchorKey?: string | number;
  width?: number;
  maxHeight?: number;
  children: ReactNode;
  /** Pinned under the scrolling body (a summary, actions). */
  footer?: ReactNode;
  className?: string;
  /** What it is, for screen readers ("Product details"). */
  label?: string;
  /** Marks the panel for tests / styles (was data-app-panel on the old side panels). */
  name?: string;
}

export function FloatingPanel({ title, subtitle, leading, actions, onClose, anchorKey, width = 420, maxHeight = 560, children, footer, className, label, name }: FloatingPanelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const specimen = useSpecimen();
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  // Open beside the click (and again when the content switches to another row).
  useLayoutEffect(() => {
    const h = Math.min(ref.current?.offsetHeight ?? maxHeight, window.innerHeight - EDGE * 2);
    setPos(place(lastAnchor, Math.min(width, window.innerWidth - EDGE * 2), h));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorKey]);

  // Esc closes (unless something inside, like a menu, handled it first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Keep it on screen when the window shrinks.
  useEffect(() => {
    const onResize = () =>
      setPos((p) => {
        if (!p || !ref.current) return p;
        const { offsetWidth: w, offsetHeight: h } = ref.current;
        return { left: Math.min(Math.max(EDGE, p.left), window.innerWidth - w - EDGE), top: Math.min(Math.max(EDGE, p.top), window.innerHeight - h - EDGE) };
      });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const onDragStart = (e: React.PointerEvent) => {
    if (!pos || (e.target as Element).closest("button")) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, left: pos.left, top: pos.top };
  };
  const onDragMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !ref.current) return;
    const { offsetWidth: w, offsetHeight: h } = ref.current;
    setPos({
      left: Math.min(Math.max(EDGE, d.left + e.clientX - d.x), window.innerWidth - w - EDGE),
      top: Math.min(Math.max(EDGE, d.top + e.clientY - d.y), window.innerHeight - h - EDGE),
    });
  };
  const onDragEnd = () => (drag.current = null);

  return createPortal(
    <motion.div
      ref={ref}
      key={anchorKey}
      data-floating-panel={name ?? ""}
      role="dialog"
      aria-modal={false}
      aria-label={label}
      initial={reduce ? false : { opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={ui(OPEN)}
      onClick={(e) => e.stopPropagation()}
      className={cn("fixed z-40 isolate flex flex-col overflow-hidden [filter:drop-shadow(0_10px_24px_rgb(16_20_60/0.14))_drop-shadow(0_1px_3px_rgb(16_20_60/0.08))]", className)}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width: `min(${width}px, calc(100vw / var(--ui-scale, 1) - ${EDGE * 2}px))`, maxHeight: `min(${maxHeight}px, calc(100vh / var(--ui-scale, 1) - ${EDGE * 2}px))` }}
    >
      <div
        className="flex shrink-0 cursor-grab select-none items-center gap-3 border-b border-border py-2.5 pl-3 pr-10 active:cursor-grabbing"
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        title="Drag to move"
      >
        {leading}
        <div className="min-w-0 flex-1">
          <div className="truncate font-heading text-sm font-semibold text-foreground">{title}</div>
          {subtitle && <div className="truncate text-2xs text-muted-foreground">{subtitle}</div>}
        </div>
        {actions}
        <GripHorizontal aria-hidden className="h-3.5 w-3.5 shrink-0 text-faint" />
      </div>
      {/* Scooped top-right corner with the close disc, like every popup. */}
      <NotchFrame geometry={NOTCH_POPUP} />
      <button type="button" onClick={onClose} aria-label="Close" title="Close (Esc)" className={NOTCH_DISC_CLASS} style={notchDisc(NOTCH_POPUP)} onPointerDown={(e) => e.stopPropagation()}>
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      {footer && <div className="shrink-0 border-t border-border">{footer}</div>}
    </motion.div>,
    // On the design system page it is laid out in place (design-system.css) instead of floating.
    specimen?.host ?? document.body,
  );
}
