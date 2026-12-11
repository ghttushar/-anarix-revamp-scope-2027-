import { toast } from "@/lib/toast";
import { toastMs } from "@/lib/motion";

/**
 * Download rows as a CSV file (client-side), with no toast. The app's one CSV writer: use `exportCsv` for an export
 * the user asked for (it also says what happened).
 */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export rows as CSV and say what actually happened (§6.2 step 3): "Exported 45 campaigns · campaigns.csv".
 * Replaces the old "Exporting data as CSV…" success toasts that fired before anything was exported.
 */
export function exportCsv(filename: string, header: string[], rows: (string | number)[][], noun = "rows") {
  try {
    downloadCsv(filename, header, rows);
    const label = `Exported ${rows.length.toLocaleString()} ${noun}`;
    toast.success(label, { description: filename, duration: toastMs(`${label} ${filename}`) });
  } catch (e) {
    toast.error("Export didn't finish", { description: "Nothing was downloaded. Try again." });
    throw e;
  }
}

/** Export whatever the table next to the export button currently shows (visible header and body cells). */
export function exportVisibleTable(from: Element | null, filename: string, noun = "rows") {
  // start at the clicked export button (still focused) and walk up to the first ancestor that holds a table
  let scope: Element | null = from ?? document.activeElement;
  while (scope && !scope.querySelector("table")) scope = scope.parentElement;
  const table = (scope ?? document).querySelector("[data-table-frame] table, table");
  if (!table) {
    toast.error("Nothing to export", { description: "This table has no rows right now." });
    return;
  }
  const clean = (el: Element) => (el.textContent ?? "").replace(/s+/g, " ").trim();
  const header = Array.from(table.querySelectorAll("thead tr:first-child th")).map(clean);
  const rows = Array.from(table.querySelectorAll("tbody tr"))
    .filter((tr) => !tr.hasAttribute("data-empty-row"))
    .map((tr) => Array.from(tr.querySelectorAll("td")).map(clean));
  exportCsv(filename, header, rows, noun);
}
