/**
 * Edited fields, app-wide: in any table (.pulse-table), a field the user has changed and not yet saved gets a green
 * border (data-field-edited), and its row turns green (data-row-edited, index.css). Green, because a change isn't a mistake: red is
 * kept for errors.
 *
 * It works from the table itself, so every table gets it without wiring:
 * - When a field becomes editable (it mounts in edit mode, or stops being disabled / read-only), its value then is
 *   its starting value.
 * - While its value differs from that, it's marked; set it back and the mark goes.
 * - Saving or leaving edit mode clears it: the field goes away or turns read-only again, or its row drops
 *   data-edited (Campaign Manager's unsaved-row flag), which takes the current values as the new start.
 *
 * - A field's starting value is remembered by its place in the row (cell + position in the cell), not by the element:
 *   a cell that redraws its field when the value is kept (the budget box does) still shows the change.
 *
 * Fields: text/number inputs, textareas, selects, dropdown triggers (role=combobox), date fields, switches and toggle
 * buttons (aria-pressed). Row-selection checkboxes don't count. A field over its limit (aria-invalid) is red instead,
 * shakes, and turns its whole row red (data-row-invalid, index.css).
 */
const FIELDS = 'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), textarea, select, button[role="combobox"], button[role="switch"], button[aria-pressed], button[data-date-field]';
/** Per row: each field's starting value, keyed by "cell:position". */
const starts = new WeakMap<Element, Map<string, string>>();
const wasEdited = new WeakSet<Element>();

function valueOf(el: Element): string {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return el.value;
  if (el.getAttribute("role") === "switch") return el.getAttribute("aria-checked") ?? el.getAttribute("data-state") ?? "";
  if (el.hasAttribute("aria-pressed")) return el.getAttribute("aria-pressed") ?? "";
  return (el.textContent ?? "").trim();
}

function editable(el: Element) {
  if ((el as HTMLInputElement).disabled || el.hasAttribute("readonly") || el.getAttribute("aria-readonly") === "true") return false;
  return true;
}

/** Flags the row while something in it matches, so index.css can color the row without a slow :has(). */
function mark(row: Element, flag: string, selector: string) {
  const on = !!row.querySelector(selector);
  if (on !== row.hasAttribute(flag)) row.toggleAttribute(flag, on);
}

function scan() {
  queued = false;
  document.querySelectorAll(".pulse-table > tbody > tr").forEach((row) => {
    // Campaign Manager saved this row (it dropped its unsaved flag): today's values are the new start.
    const rebase = wasEdited.has(row) && !row.hasAttribute("data-edited");
    if (row.hasAttribute("data-edited")) wasEdited.add(row);
    else wasEdited.delete(row);
    const fields = row.querySelectorAll(FIELDS);
    let map = starts.get(row);
    // No fields left (edit mode closed, or the row saved and went read-only): forget the starting values.
    if (rebase || fields.length === 0) map?.clear();
    if (!map) starts.set(row, (map = new Map()));
    const seen = new Map<Element, number>();
    fields.forEach((el) => {
      const cell = el.closest("td");
      const n = seen.get(cell ?? row) ?? 0;
      seen.set(cell ?? row, n + 1);
      const key = `${(cell as HTMLTableCellElement | null)?.cellIndex ?? -1}:${n}`;
      if (!editable(el)) {
        map!.delete(key);
        el.removeAttribute("data-field-edited");
        return;
      }
      const v = valueOf(el);
      if (!map!.has(key)) map!.set(key, v);
      const changed = map!.get(key) !== v;
      if (changed !== el.hasAttribute("data-field-edited")) el.toggleAttribute("data-field-edited", changed);
    });
    mark(row, "data-row-edited", "[data-field-edited]");
    mark(row, "data-row-invalid", '[aria-invalid="true"]');
  });
}

let queued = false;
function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(scan);
}

export function installEditedFields() {
  if (typeof document === "undefined") return;
  // Typing doesn't touch the DOM tree, so listen for it; everything else (dropdown picks, switches, bulk edits,
  // rows mounting, edit mode toggling) shows up as a DOM change.
  document.addEventListener("input", queue, true);
  document.addEventListener("change", queue, true);
  new MutationObserver(queue).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["value", "aria-checked", "aria-pressed", "data-state", "disabled", "readonly", "data-edited", "aria-invalid"],
  });
  queue();
}
