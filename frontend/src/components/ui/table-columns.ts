/**
 * Column behaviour for the app's one table (ui/table.tsx), done on the DOM so every table gets it without changes:
 *
 *  1. Sticky stacking — fixed (`.sticky`) and pinned (inline `position: sticky`) columns stack from the left by their
 *     real widths.
 *  2. Pinned columns come first — a pinned column moves (visually, with transforms) to just after the fixed columns,
 *     and the columns it passed shift right to close its old slot. Transforms keep React's DOM untouched, and work
 *     the same for the header, body and totals rows (colSpans included).
 *  3. "Going under" edge — the last fixed/pinned column carries `data-sticky-edge`; once the table is scrolled
 *     sideways the scroller gets `data-scrolled-x`, and CSS casts a soft shadow off that edge so columns read as
 *     sliding underneath it.
 *  4. Resizable columns — a grip on each header's right edge drags its width (double-click resets). Widths are
 *     remembered per page + column label for the session.
 */

const isFixed = (cell: HTMLTableCellElement) => cell.classList.contains("sticky");
const isPinned = (cell: HTMLTableCellElement) => !isFixed(cell) && cell.style.position === "sticky";
const isStickyCell = (cell: HTMLTableCellElement) => isFixed(cell) || isPinned(cell);

type Cols = { x: number[]; w: number[]; fixed: boolean[]; pinned: boolean[] };

/** Natural column geometry from the header row (widths aren't changed by sticky or transforms). */
function readColumns(table: HTMLTableElement): Cols | null {
  const head = table.tHead?.rows[0] ?? table.rows[0];
  if (!head) return null;
  const cols: Cols = { x: [], w: [], fixed: [], pinned: [] };
  let x = 0;
  for (const cell of Array.from(head.cells)) {
    const w = cell.getBoundingClientRect().width / cell.colSpan;
    for (let i = 0; i < cell.colSpan; i++) {
      cols.x.push(x);
      cols.w.push(w);
      cols.fixed.push(isFixed(cell));
      cols.pinned.push(isPinned(cell));
      x += w;
    }
  }
  return cols;
}

/** Sticky `left` offsets: the summed width of the sticky columns before each one (fixed first, then pinned). */
export function layoutStickyColumns(table: HTMLTableElement) {
  const cols = readColumns(table);
  if (!cols) return;
  const sticky = cols.w.map((w, i) => (cols.fixed[i] || cols.pinned[i] ? w : 0));
  if (!sticky.some(Boolean)) {
    table.querySelectorAll("[data-sticky-edge]").forEach((c) => c.removeAttribute("data-sticky-edge"));
    return;
  }
  // pinned columns go after all the fixed ones, whatever their natural position
  const fixedW = cols.w.reduce((s, w, i) => s + (cols.fixed[i] ? w : 0), 0);
  const leftOf = (i: number) =>
    cols.fixed[i]
      ? cols.w.slice(0, i).reduce((s, w, k) => s + (cols.fixed[k] ? w : 0), 0)
      : fixedW + cols.w.slice(0, i).reduce((s, w, k) => s + (cols.pinned[k] ? w : 0), 0);
  // the edge: the sticky column that ends furthest right
  let edge = -1;
  let edgeEnd = -1;
  cols.w.forEach((w, i) => {
    if (!(cols.fixed[i] || cols.pinned[i])) return;
    const end = leftOf(i) + w;
    if (end > edgeEnd) { edgeEnd = end; edge = i; }
  });
  for (const row of Array.from(table.rows)) {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      if (isStickyCell(cell)) {
        const left = `${leftOf(c)}px`;
        if (cell.style.left !== left) cell.style.left = left;
      }
      const last = c + cell.colSpan - 1;
      const isEdge = isStickyCell(cell) && c <= edge && edge <= last;
      if (isEdge !== cell.hasAttribute("data-sticky-edge")) cell.toggleAttribute("data-sticky-edge", isEdge);
      c += cell.colSpan;
    }
  }
}

/** Pinned columns visually move to the front; the columns they passed shift right. Call on layout and on scroll. */
export function layoutPinnedOrder(table: HTMLTableElement, scrollLeft: number) {
  const cols = readColumns(table);
  if (!cols) return;
  const anyPinned = cols.pinned.some(Boolean);
  for (const row of Array.from(table.rows)) {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      let t = 0;
      if (anyPinned) {
        if (isPinned(cell)) {
          // sticky shows it at max(naturalX − scroll, left); pull it to `left` whenever it isn't stuck there yet
          const left = parseFloat(cell.style.left) || 0;
          t = Math.min(0, left - cols.x[c] + scrollLeft);
        } else if (!isFixed(cell)) {
          // shift right by every pinned column that started to the right of this one (it jumped over us)
          for (let k = 0; k < cols.x.length; k++) if (cols.pinned[k] && cols.x[k] > cols.x[c]) t += cols.w[k];
        }
      }
      const tf = t ? `translateX(${t.toFixed(1)}px)` : "";
      if (cell.style.transform !== tf) cell.style.transform = tf;
      c += cell.colSpan;
    }
  }
}

/* ───── resizable columns ───── */

const keyFor = (th: HTMLTableCellElement) => `anx:colw:${location.pathname}:${(th.textContent || "").trim().slice(0, 40)}`;

function readWidth(th: HTMLTableCellElement): number | null {
  try {
    const v = sessionStorage.getItem(keyFor(th));
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}
function saveWidth(th: HTMLTableCellElement, w: number | null) {
  try {
    if (w == null) sessionStorage.removeItem(keyFor(th));
    else sessionStorage.setItem(keyFor(th), String(Math.round(w)));
  } catch {
    /* storage blocked: widths just don't persist */
  }
}

/** Apply a width to a whole column: header and every cell, clipping (with an ellipsis) when narrower than content. */
function applyWidth(table: HTMLTableElement, colIndex: number, w: number | null) {
  for (const row of Array.from(table.rows)) {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      if (c === colIndex && cell.colSpan === 1) {
        // A header never clips its sort / pin controls: the column can't go narrower than them plus a bit of label,
        // and only the label part takes the ellipsis.
        if (w != null && cell.tagName === "TH") {
          let controls = 0;
          cell.querySelectorAll<HTMLElement>("[data-head-control]").forEach((n) => (controls += n.offsetWidth));
          if (controls) w = Math.max(w, controls + 48);
        }
        const v = w == null ? "" : `${w}px`;
        cell.style.width = v;
        cell.style.minWidth = v;
        cell.style.maxWidth = v;
        const head = cell.tagName === "TH" && cell.querySelector("[data-head-control]");
        cell.style.overflow = w == null || head ? "" : "hidden";
        cell.style.textOverflow = w == null || head ? "" : "ellipsis";
      }
      c += cell.colSpan;
    }
  }
}

/** Put a drag grip on each header cell (once) and re-apply remembered widths (new rows need them too). */
export function setupResizableColumns(table: HTMLTableElement, onChange: () => void) {
  const head = table.tHead?.rows[0];
  if (!head) return;
  let c = 0;
  for (const th of Array.from(head.cells)) {
    const index = c;
    c += th.colSpan;
    if (th.colSpan !== 1 || th.querySelector("[role=checkbox]")) continue;
    const saved = readWidth(th);
    if (saved) applyWidth(table, index, saved);
    if (th.querySelector(":scope > [data-col-resize]")) continue;
    if (getComputedStyle(th).position === "static") th.style.position = "relative";
    const grip = document.createElement("span");
    grip.setAttribute("data-col-resize", "");
    grip.setAttribute("role", "separator");
    grip.setAttribute("aria-orientation", "vertical");
    grip.setAttribute("aria-label", "Drag to resize column, double-click to reset");
    grip.title = "Drag to resize · double-click to reset";
    grip.addEventListener("click", (e) => e.stopPropagation());
    grip.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      saveWidth(th, null);
      applyWidth(table, index, null);
      onChange();
    });
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startW = th.getBoundingClientRect().width;
      grip.setPointerCapture(e.pointerId);
      table.setAttribute("data-resizing", "");
      const move = (ev: PointerEvent) => {
        const w = Math.max(56, Math.round(startW + ev.clientX - startX));
        applyWidth(table, index, w);
        onChange();
      };
      const up = () => {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        table.removeAttribute("data-resizing");
        saveWidth(th, th.getBoundingClientRect().width);
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
    });
    th.appendChild(grip);
  }
}

/* ───── totals dock ───── */

/**
 * The totals row, docked to the bottom of the screen (the Campaign Creator footer's level) while the table's own
 * totals row is below the fold. It's a `position: fixed` copy of that row — so page scrolling can't move it — with
 * each cell lined up under its column and following the table's sideways scroll. When the table's end comes on
 * screen, the real row takes over and the dock slides away.
 */
export function createTotalsDock(table: HTMLTableElement) {
  let dock: HTMLDivElement | null = null;
  let inner: HTMLTableElement | null = null;
  let source: HTMLTableRowElement | null = null;
  const row = () => table.querySelector<HTMLTableRowElement>(":scope > tfoot[data-totals-foot] > tr");

  const destroy = () => {
    if (source) source.style.visibility = "";
    dock?.remove();
    dock = inner = source = null;
  };

  const place = () => {
    const tr = source;
    const scroller = table.parentElement;
    if (!dock || !inner || !tr || !scroller) return;
    const box = scroller.getBoundingClientRect();
    const dockH = dock.offsetHeight || 64;
    const dockTop = window.innerHeight - dockH;
    tr.style.visibility = "";
    const real = tr.getBoundingClientRect();
    const head = table.tHead?.getBoundingClientRect();
    // on while the real totals are below the dock and some of the table is above it
    const on = box.width > 0 && real.top > dockTop + 1 && (head ? head.bottom < dockTop - 24 : box.top < dockTop - 24);
    dock.classList.toggle("is-on", on);
    tr.style.visibility = on ? "hidden" : "";
    dock.style.left = `${box.left + scroller.clientLeft}px`;
    dock.style.width = `${scroller.clientWidth}px`;
    if (!on) return;
    // line every copied cell up with its original (pinned / sticky / scrolled cells included)
    const copies = inner.tBodies[0]?.rows[0]?.cells ?? inner.querySelector("tr")!.cells;
    const originals = tr.cells;
    const innerLeft = inner.getBoundingClientRect().left;
    for (let i = 0; i < copies.length && i < originals.length; i++) {
      const o = originals[i].getBoundingClientRect();
      const c = copies[i] as HTMLElement;
      const dx = o.left - (innerLeft + c.offsetLeft);
      c.style.transform = Math.abs(dx) < 0.5 ? "" : `translateX(${dx.toFixed(1)}px)`;
      const sticky = originals[i].classList.contains("sticky") || originals[i].style.position === "sticky";
      c.style.zIndex = sticky ? "2" : "";
      c.style.position = "relative";
    }
  };

  /** Copy the current totals row (call after each render: values, columns or widths may have changed). */
  const rebuild = () => {
    const tr = row();
    if (!tr) return destroy();
    source = tr;
    if (!dock) {
      dock = document.createElement("div");
      dock.setAttribute("data-totals-dock", "");
      dock.setAttribute("aria-hidden", "true");
      inner = document.createElement("table");
      dock.appendChild(inner);
      document.body.appendChild(dock);
    }
    inner!.className = table.className;
    inner!.style.tableLayout = "fixed";
    inner!.style.width = `${table.offsetWidth}px`;
    const head = table.tHead?.rows[0];
    const cols = document.createElement("colgroup");
    if (head) for (const th of Array.from(head.cells)) {
      const w = th.getBoundingClientRect().width / th.colSpan;
      for (let i = 0; i < th.colSpan; i++) {
        const col = document.createElement("col");
        col.style.width = `${w}px`;
        cols.appendChild(col);
      }
    }
    const body = document.createElement("tbody");
    const copy = tr.cloneNode(true) as HTMLTableRowElement;
    copy.removeAttribute("style");
    for (const c of Array.from(copy.cells)) {
      c.style.left = "";
      c.style.transform = "";
      c.style.visibility = "";
    }
    body.appendChild(copy);
    inner!.replaceChildren(cols, body);
    place();
  };

  return { rebuild, place, destroy };
}
