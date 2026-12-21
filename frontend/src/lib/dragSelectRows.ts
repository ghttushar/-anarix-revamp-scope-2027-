/*
  Drag to select rows, app-wide (like Photoshop's layer eyes): press on a row's checkbox and drag up or down; every
  row you sweep over takes the new state of the box you pressed (all ticked, or all cleared). Dragging back shrinks the
  sweep and puts rows outside it back as they were. A plain click still just toggles one box.

  Works on every table whose body rows carry the shared checkbox (button[role="checkbox"], components/ui/checkbox):
  the data tables and the add-product pickers alike. Rows with a disabled box are skipped; the header's select-all
  box is left alone. Near the top or bottom edge of the scrolling area the list scrolls along.
*/

import { flushSync } from "react-dom";

const BOX = 'button[role="checkbox"]';
const START_PX = 4; // how far the pointer moves before a press becomes a drag
const EDGE = 40; // px from the scroller's edge where auto-scroll kicks in

interface Sweep {
  rows: HTMLTableRowElement[];
  boxes: HTMLElement[];
  original: boolean[];
  start: number;
  target: boolean;
  x: number;
  y: number;
  lastY: number;
  dragging: boolean;
  scroller: HTMLElement | null;
  raf: number;
}

let sweep: Sweep | null = null;

const isChecked = (box: HTMLElement) => box.getAttribute("data-state") === "checked" || box.getAttribute("aria-checked") === "true";
const usable = (box: HTMLElement | null): box is HTMLElement => !!box && !box.hasAttribute("disabled") && box.getAttribute("aria-disabled") !== "true";

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement as HTMLElement | null;
}

/** The row under the pointer's height, clamped to the first/last row. */
function rowAt(s: Sweep, y: number): number {
  const first = s.rows[0].getBoundingClientRect();
  if (y < first.top) return 0;
  for (let i = 0; i < s.rows.length; i++) {
    const r = s.rows[i].getBoundingClientRect();
    if (y < r.bottom) return i;
  }
  return s.rows.length - 1;
}

function apply(s: Sweep, y: number) {
  const cur = rowAt(s, y);
  const lo = Math.min(s.start, cur);
  const hi = Math.max(s.start, cur);
  for (let i = 0; i < s.rows.length; i++) {
    const want = i >= lo && i <= hi ? s.target : s.original[i];
    // Read the box as it is now: ticking a parent product can tick its variants too, so remembered states go stale.
    const box = s.rows[i].isConnected ? s.rows[i].querySelector<HTMLElement>(BOX) : null;
    if (!usable(box) || isChecked(box) === want) continue;
    // Each click renders before the next (flushSync): tables update their selection from the last render, so clicks
    // fired in one batch would overwrite each other.
    flushSync(() => box.click());
  }
}

function autoScroll() {
  const s = sweep;
  if (!s || !s.dragging || !s.scroller) return;
  const sc = s.scroller;
  const isDoc = sc === document.scrollingElement;
  const top = isDoc ? 0 : sc.getBoundingClientRect().top;
  const bottom = isDoc ? window.innerHeight : sc.getBoundingClientRect().bottom;
  const dy = s.lastY < top + EDGE ? -Math.ceil((top + EDGE - s.lastY) / 4) : s.lastY > bottom - EDGE ? Math.ceil((s.lastY - (bottom - EDGE)) / 4) : 0;
  if (dy) {
    sc.scrollTop += dy;
    apply(s, s.lastY);
  }
  s.raf = requestAnimationFrame(autoScroll);
}

function onDown(e: PointerEvent) {
  if (e.button !== 0 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || e.pointerType === "touch") return;
  const box = (e.target as Element | null)?.closest<HTMLElement>(BOX);
  if (!usable(box)) return;
  const row = box.closest("tr");
  const body = row?.closest("tbody");
  if (!row || !body) return;
  const rows: HTMLTableRowElement[] = [];
  const boxes: HTMLElement[] = [];
  for (const r of Array.from(body.rows)) {
    const b = r.querySelector<HTMLElement>(BOX);
    if (usable(b)) { rows.push(r); boxes.push(b); }
  }
  const start = rows.indexOf(row);
  if (start < 0 || rows.length < 2) return;
  const original = boxes.map(isChecked);
  sweep = { rows, boxes, original, start, target: !original[start], x: e.clientX, y: e.clientY, lastY: e.clientY, dragging: false, scroller: scrollParent(body), raf: 0 };
}

function onMove(e: PointerEvent) {
  const s = sweep;
  if (!s) return;
  s.lastY = e.clientY;
  if (!s.dragging) {
    if (Math.abs(e.clientY - s.y) < START_PX && Math.abs(e.clientX - s.x) < START_PX) return;
    s.dragging = true;
    document.documentElement.setAttribute("data-row-sweep", "");
    window.getSelection()?.removeAllRanges();
    s.raf = requestAnimationFrame(autoScroll);
  }
  e.preventDefault();
  apply(s, e.clientY);
}

function onUp() {
  const s = sweep;
  sweep = null;
  if (!s?.dragging) return;
  cancelAnimationFrame(s.raf);
  document.documentElement.removeAttribute("data-row-sweep");
  // The release would otherwise "click" whatever box it lands on and undo that row; swallow that one click.
  const swallow = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault(); };
  window.addEventListener("click", swallow, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
}

let installed = false;
export function installDragSelectRows() {
  if (installed) return;
  installed = true;
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", onUp, true);
  document.addEventListener("pointercancel", onUp, true);
  // A drag that starts on a checkbox must not start a native drag or text selection.
  document.addEventListener("dragstart", (e) => { if (sweep) e.preventDefault(); }, true);
  document.addEventListener("selectstart", (e) => { if (sweep?.dragging) e.preventDefault(); }, true);
}
