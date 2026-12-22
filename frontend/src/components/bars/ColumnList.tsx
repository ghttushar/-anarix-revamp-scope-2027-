import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Check, GripVertical } from "lucide-react";
import { moveColumn } from "@/components/tables/columnOrder";
import { cn } from "@/lib/utils";

export interface MenuColumn {
  id: string;
  label: string;
  visible: boolean;
  /** Always first (the name column, edit mode's Active switch): it can be hidden, not moved. */
  locked?: boolean;
}

interface Drag {
  id: string;
  /** Where the picked-up row floats: just below and beside the pointer, so it never covers the drop line. */
  x: number;
  y: number;
  /** The gap it would drop into: 0 = above the first movable row. */
  gap: number;
  /** The drop line's place inside the list. */
  line: number;
}

const START = 4; // px of travel before a press becomes a drag (less is a click: show / hide)

/**
 * The Columns menu's list. Click a row to show or hide its column; drag it to move the column. The dragged row lifts off
 * and follows the pointer while a primary line marks the place it will drop into. Arrow keys on a row's grip move it one
 * step. Escape puts it back.
 */
export function ColumnList({ columns, onToggle, onReorder }: { columns: MenuColumn[]; onToggle: (id: string) => void; onReorder?: (ids: string[]) => void }) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const justDragged = useRef(false);
  const movable = columns.filter((c) => !c.locked);
  useEffect(() => () => stop.current?.(), []);

  const commit = (id: string, before: string | null) => {
    const ids = columns.map((c) => c.id);
    const next = moveColumn(ids, id, before);
    if (next.join() !== ids.join()) onReorder?.(next);
  };

  const press = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    if (!onReorder || e.button !== 0) return;
    const list = box.current!;
    const from = { x: e.clientX, y: e.clientY };
    let at = from;
    let live: Drag | null = null;
    let frame = 0;

    const place = () => {
      const lb = list.getBoundingClientRect();
      const rows = [...list.querySelectorAll<HTMLElement>("[data-column-row]:not([data-locked])")].map((r) => r.getBoundingClientRect());
      const gap = rows.filter((r) => at.y > r.top + r.height / 2).length;
      const edge = gap < rows.length ? rows[gap].top : rows[rows.length - 1].bottom;
      live = { id, x: at.x + 10, y: at.y + 8, gap, line: edge - lb.top + list.scrollTop };
      setDrag(live);
    };
    // near the list's top or bottom edge, the list scrolls by itself
    const tick = () => {
      const lb = list.getBoundingClientRect();
      const step = at.y < lb.top + 24 ? -6 : at.y > lb.bottom - 24 ? 6 : 0;
      if (step) { list.scrollTop += step; place(); }
      frame = requestAnimationFrame(tick);
    };
    const move = (ev: PointerEvent) => {
      at = { x: ev.clientX, y: ev.clientY };
      if (!live) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < START) return;
        document.documentElement.setAttribute("data-column-drag", "");
        frame = requestAnimationFrame(tick);
      }
      ev.preventDefault();
      place();
    };
    const end = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", key, true);
      document.documentElement.removeAttribute("data-column-drag");
      stop.current = null;
      if (live) {
        // the click that follows a drop must not also show / hide the column
        justDragged.current = true;
        window.setTimeout(() => { justDragged.current = false; }, 0);
      }
      live = null;
      setDrag(null);
    };
    const up = () => {
      const done = live;
      end();
      if (done) commit(id, movable[done.gap]?.id ?? null);
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || !live) return;
      ev.preventDefault();
      ev.stopPropagation(); // the menu stays open
      end();
    };
    stop.current = end;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", key, true);
  };

  const nudge = (e: React.KeyboardEvent, id: string) => {
    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const i = movable.findIndex((c) => c.id === id);
    if (i + by < 0 || i + by >= movable.length) return;
    commit(id, movable[by < 0 ? i - 1 : i + 2]?.id ?? null);
  };

  const face = (c: MenuColumn) => (
    <>
      {/* drawn, not the Checkbox: the whole row is the button, and a button can't sit in a button */}
      <span aria-hidden className={cn("flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border", c.visible ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card")}>
        {c.visible && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1 truncate text-foreground">{c.label}</span>
    </>
  );
  const dragged = drag && columns.find((c) => c.id === drag.id);

  return (
    <div ref={box} className="relative max-h-[320px] overflow-auto p-1">
      {columns.map((c) => (
        <motion.div
          key={c.id}
          layout={reduce ? false : "position"}
          transition={{ type: "spring", stiffness: 620, damping: 44 }}
          data-column-row
          data-locked={c.locked || undefined}
          onPointerDown={c.locked ? undefined : (e) => press(e, c.id)}
          className={cn(
            "flex h-8 w-full select-none items-center rounded-md px-2 text-xs transition-colors",
            !drag && "hover:bg-hover",
            drag?.id === c.id && "opacity-35",
          )}
        >
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={c.visible}
            onClick={() => !justDragged.current && onToggle(c.id)}
            className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
          >
            {face(c)}
          </button>
          {onReorder && !c.locked && (
            <button
              type="button"
              aria-label={`Move ${c.label}. Drag, or use the up and down arrow keys`}
              title="Drag to move"
              data-keep-ink
              onKeyDown={(e) => nudge(e, c.id)}
              className="flex h-6 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground/70 hover:text-foreground"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}
        </motion.div>
      ))}
      {drag && (
        <span aria-hidden data-column-line className="pointer-events-none absolute inset-x-1 z-10 h-0.5 -translate-y-1/2 rounded-full bg-primary" style={{ top: drag.line }}>
          <span className="absolute -left-0.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-primary" />
        </span>
      )}
      {drag && dragged && createPortal(
        <div
          aria-hidden
          data-column-ghost
          className="pointer-events-none fixed left-0 top-0 z-[120] flex h-8 min-w-[140px] max-w-[240px] items-center gap-2 rounded-md border border-primary/50 bg-popover px-2 text-xs"
          style={{ transform: `translate(${drag.x}px, ${drag.y}px)`, boxShadow: "0 12px 28px -8px rgb(16 20 60 / 0.35), 0 2px 6px rgb(16 20 60 / 0.12)" }}
        >
          {face(dragged)}
          <GripVertical className="h-3.5 w-3.5 text-primary-text" />
        </div>,
        document.body,
      )}
    </div>
  );
}
