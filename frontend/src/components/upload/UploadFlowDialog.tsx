import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, Download, FileText, Info, Loader2, X } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/lib/toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UploadMorph, type UploadPhase } from "@/components/motion/UploadMorph";
import { cn } from "@/lib/utils";

/*
  The app's one upload dialog (bulk edits, COGS, any table upload). Same layout everywhere:
    header → downloads (data / template) → the morphing drop zone → an optional note → one card per file → footer.
  Every file walks the same states, each with its own look:
    validating (thin running bar) · failed (red strip listing the issues) · ready · uploading · processing (running
    bar) · applied (green strip) · applied with conflicts (amber strip: a small conflict table + a report download).
*/

export type UploadFileStatus = "validating" | "failed" | "ready" | "uploading" | "processing" | "applied" | "conflicts";

/** What processing one file came back with. */
export interface UploadResult {
  /** Rows applied. */
  applied: number;
  /** Rows that couldn't be applied, as a small table. */
  conflicts?: { columns: string[]; rows: string[][] };
}

export interface UploadItem {
  id: string;
  name: string;
  size: number;
  status: UploadFileStatus;
  errors: string[];
  rows?: number;
  result?: UploadResult;
  file?: File;
}

const STATUS_META: Record<UploadFileStatus, { label: string; tone: string }> = {
  validating: { label: "Checking…", tone: "bg-primary/10 text-primary-text" },
  failed: { label: "Failed", tone: "bg-destructive/10 text-destructive" },
  ready: { label: "Ready", tone: "bg-primary/10 text-primary-text" },
  uploading: { label: "Uploading…", tone: "bg-primary/10 text-primary-text" },
  processing: { label: "Processing…", tone: "bg-primary/10 text-primary-text" },
  applied: { label: "Applied", tone: "bg-success/10 text-success" },
  conflicts: { label: "Applied with conflicts", tone: "bg-warning/10 text-warning" },
};

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Prototype only (the footer's Simulate menu): how the next upload ends. "auto" runs the dialog's own processing. */
type Simulate = "auto" | "success" | "conflicts" | "fail";
const SIMULATE_LABEL: Record<Simulate, string> = {
  auto: "As usual",
  success: "Success, every row applied",
  conflicts: "Applied with conflicts",
  fail: "Upload fails",
};

const makeId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

function FileIcon({ status }: { status: UploadFileStatus }) {
  if (status === "failed") return <AlertCircle className="h-4 w-4 text-destructive" />;
  if (status === "applied") return <CheckCircle2 className="h-4 w-4 text-success" />;
  if (status === "conflicts") return <AlertTriangle className="h-4 w-4 text-warning" />;
  if (status === "processing") return <Loader2 className="h-4 w-4 animate-spin text-primary-text" />;
  return <FileText className="h-4 w-4 text-primary-text" />;
}

export interface UploadFlowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Extra help on the ⓘ beside the title. */
  titleTip?: string;
  /** Buttons over the drop zone (download the data / a template). */
  downloads?: { label: string; onClick: () => void }[];
  downloadsLabel?: string;
  /** File types, e.g. ".csv" or ".csv,.xlsx,.xls". */
  accept: string;
  maxSizeMB: number;
  /** Row limit per file (checked on CSVs). */
  maxRows?: number;
  /** Under the drop zone's prompt, e.g. "CSV only, up to 10 MB". */
  hint: string;
  /** A note under the drop zone. */
  notice?: ReactNode;
  /** The drop zone's line once everything is uploaded. */
  doneNote: string;
  /** What a row is called in results ("row", "COGS row"). */
  rowNoun?: string;
  /** Rows shown on first open (to preview the states). */
  seed?: UploadItem[];
  /** Opens with the upload already at this moment (the design system page shows each one). */
  seedRun?: { phase: UploadPhase; percent: number };
  /** Turns one uploaded file into its result. Default: every row applied. */
  process?: (item: UploadItem) => UploadResult | Promise<UploadResult>;
  /** Called with the files once they're applied. */
  onUploaded?: (files: File[]) => void;
  /** "Download report" on a file with conflicts. */
  onDownloadReport?: (item: UploadItem) => void;
}

export function UploadFlowDialog({
  open,
  onOpenChange,
  title,
  description,
  titleTip,
  downloads = [],
  downloadsLabel = "Download data",
  accept,
  maxSizeMB,
  maxRows,
  hint,
  notice,
  doneNote,
  rowNoun = "row",
  seed = [],
  seedRun,
  process,
  onUploaded,
  onDownloadReport,
}: UploadFlowDialogProps) {
  const [items, setItems] = useState<UploadItem[]>(seed);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [run, setRun] = useState<{ phase: UploadPhase; ids: string[]; names: string[]; percent: number } | null>(
    seedRun ? { ...seedRun, ids: seed.map((i) => i.id), names: seed.map((i) => i.name) } : null,
  );
  const [simulate, setSimulate] = useState<Simulate>("auto");
  const timer = useRef<number>();
  const stop = () => {
    window.clearInterval(timer.current);
    window.clearTimeout(timer.current);
  };
  useEffect(() => stop, []);
  const readyCount = useMemo(() => items.filter((i) => i.status === "ready").length, [items]);
  const busy = run?.phase === "uploading" || run?.phase === "processing";
  const exts = useMemo(() => accept.split(",").map((a) => a.trim().toLowerCase()).filter((a) => a.startsWith(".")), [accept]);

  const close = () => {
    if (busy) return;
    stop();
    setRun(null);
    setItems(seed);
    setExpanded(new Set());
    setSimulate("auto");
    onOpenChange(false);
  };

  const validate = useCallback(
    async (file: File): Promise<{ errors: string[]; rows?: number }> => {
      const name = file.name.toLowerCase();
      if (exts.length && !exts.some((e) => name.endsWith(e))) return { errors: [`File type not supported — use ${exts.join(", ")}`] };
      if (file.size > maxSizeMB * 1024 * 1024) return { errors: [`File is ${formatFileSize(file.size)} — the limit is ${maxSizeMB} MB`] };
      if (!name.endsWith(".csv")) return { errors: [] };
      const lines = (await file.text()).split(/\r\n|\n/).filter((l) => l.trim().length > 0);
      const rows = Math.max(lines.length - 1, 0);
      const errors: string[] = [];
      if (lines.length === 0) errors.push("File is empty — no header row found");
      else if (rows === 0) errors.push("File has a header row but no data rows");
      else if (maxRows && rows > maxRows) errors.push(`File has ${rows.toLocaleString()} rows — the limit is ${maxRows.toLocaleString()} per file`);
      return { errors, rows };
    },
    [exts, maxSizeMB, maxRows],
  );

  const addFiles = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      const next: UploadItem[] = files.map((file) => ({ id: makeId(), name: file.name, size: file.size, status: "validating", errors: [], file }));
      setItems((prev) => [...prev, ...next]);
      next.forEach((item, i) =>
        validate(files[i]).then(({ errors, rows }) =>
          setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, status: errors.length ? "failed" : "ready", errors, rows } : it))),
        ),
      );
    },
    [validate],
  );

  const finish = async (ids: string[]) => {
    const snapshot = items.filter((i) => ids.includes(i.id));
    if (simulate === "fail") {
      setItems((prev) =>
        prev.map((it) => (ids.includes(it.id) ? { ...it, status: "failed", errors: ["The upload didn't go through: the server couldn't read this file. Nothing was changed; try again."] } : it)),
      );
      setRun(null);
      toast.error("Upload failed", { description: "Nothing was changed. Try again." });
      return;
    }
    const outcome = async (it: UploadItem): Promise<UploadResult> => {
      const rows = it.rows ?? 0;
      if (simulate === "success") return { applied: rows };
      if (simulate === "conflicts") {
        const own = process ? await process(it) : undefined;
        if (own?.conflicts?.rows.length) return own;
        const n = Math.max(1, Math.min(3, Math.round(rows * 0.1)));
        return {
          applied: Math.max(rows - n, 0),
          conflicts: { columns: ["Row", "Reason"], rows: Array.from({ length: n }, (_, i) => [String(i + 2), "Value doesn't match the template's format"]) },
        };
      }
      return process ? process(it) : { applied: rows };
    };
    const results = await Promise.all(snapshot.map(async (it) => [it.id, await outcome(it)] as const));
    const byId = new Map(results);
    setItems((prev) =>
      prev.map((it) => {
        const r = byId.get(it.id);
        return r ? { ...it, result: r, status: r.conflicts && r.conflicts.rows.length > 0 ? "conflicts" : "applied" } : it;
      }),
    );
    setRun((r) => (r ? { ...r, phase: "done" } : r));
    const applied = results.reduce((n, [, r]) => n + r.applied, 0);
    const conflicts = results.reduce((n, [, r]) => n + (r.conflicts?.rows.length ?? 0), 0);
    onUploaded?.(snapshot.map((s) => s.file).filter(Boolean) as File[]);
    if (conflicts > 0)
      toast.warning(`${plural(applied, rowNoun)} applied, ${plural(conflicts, "conflict")}`, { description: "Open the file's card for the rows that need fixing." });
    else toast.success("Upload complete", { description: applied ? `${plural(applied, rowNoun)} applied.` : `${plural(ids.length, "file")} submitted for processing.` });
  };

  const uploadAll = () => {
    const ready = items.filter((i) => i.status === "ready");
    if (ready.length === 0) return;
    const ids = ready.map((i) => i.id);
    setItems((prev) => prev.map((i) => (ids.includes(i.id) ? { ...i, status: "uploading" } : i)));
    setRun({ phase: "uploading", ids, names: ready.map((i) => i.name), percent: 0 });
    const total = 1400 + ready.length * 700;
    const t0 = performance.now();
    stop();
    timer.current = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / total);
      setRun((r) => (r ? { ...r, percent: 100 * (1 - Math.pow(1 - k, 1.6)) } : r));
      if (k < 1) return;
      stop();
      setItems((prev) => prev.map((it) => (ids.includes(it.id) ? { ...it, status: "processing" } : it)));
      setRun((r) => (r ? { ...r, phase: "processing", percent: 100 } : r));
      timer.current = window.setTimeout(() => void finish(ids), 1600);
    }, 80);
  };

  const cancelUpload = () => {
    stop();
    if (run) setItems((prev) => prev.map((it) => (run.ids.includes(it.id) && (it.status === "uploading" || it.status === "processing") ? { ...it, status: "ready" } : it)));
    setRun(null);
  };

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      {/* focus starts on the dialog, not on its first button: that's the "i", whose tooltip would open by itself */}
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col gap-0 p-0 outline-none" data-upload-flow onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus(); }}>
        <DialogHeader className="space-y-1 border-b border-border px-6 pb-4 pt-5 text-left">
          <DialogTitle className="flex items-center gap-1.5 text-base">
            {title}
            {titleTip && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" aria-label="About this upload" className="text-muted-foreground hover:text-foreground">
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-64 text-xs">{titleTip}</TooltipContent>
              </Tooltip>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs">{description ?? "Every file is checked before it's applied."}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {downloads.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground">{downloadsLabel}</span>
              <div className="flex gap-2">
                {downloads.map((d) => (
                  <Button key={d.label} variant="outline" size="sm" className="gap-1.5" onClick={d.onClick}>
                    <Download className="h-3.5 w-3.5" />
                    {d.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <UploadMorph
            phase={run?.phase ?? "drop"}
            percent={run?.percent ?? 0}
            files={run?.names ?? []}
            current={run ? Math.min(run.names.length, 1 + Math.floor((run.percent / 100) * run.names.length)) : 1}
            secondsLeft={run ? Math.max(1, Math.ceil(((100 - run.percent) / 100) * (1.4 + run.names.length * 0.7))) : undefined}
            doneNote={doneNote}
            accept={accept}
            hint={hint}
            onFiles={addFiles}
            onCancel={cancelUpload}
            onMore={() => setRun(null)}
          />

          {notice && (
            <p className="flex items-start gap-2 rounded-md bg-caution-50 px-3 py-2 text-2xs text-body dark:bg-warning/10">
              <Info className="mt-px h-3.5 w-3.5 shrink-0 text-warning" />
              <span>{notice}</span>
            </p>
          )}

          {/* While files upload, the progress panel above is their only view; their cards come back with the result. */}
          {items.some((i) => !(busy && run?.ids.includes(i.id))) && (
            <div className="space-y-2" data-upload-files>
              {items.filter((i) => !(busy && run?.ids.includes(i.id))).map((item) => {
                const meta = STATUS_META[item.status];
                const running = item.status === "validating" || item.status === "uploading" || item.status === "processing";
                const open = expanded.has(item.id);
                const errors = open ? item.errors : item.errors.slice(0, 3);
                const conflicts = item.result?.conflicts;
                const shownConflicts = conflicts ? (open ? conflicts.rows : conflicts.rows.slice(0, 3)) : [];
                return (
                  <div key={item.id} className="overflow-hidden rounded-lg border border-border bg-card" data-upload-file={item.status}>
                    <div className="flex items-center gap-3 px-3 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-field">
                        <FileIcon status={item.status} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                        <p className="text-2xs text-muted-foreground">
                          {formatFileSize(item.size)}
                          {typeof item.rows === "number" ? ` · ${plural(item.rows, "row")}` : ""}
                        </p>
                      </div>
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-2xs font-medium", meta.tone)}>{meta.label}</span>
                      {!running && (
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                          className="rounded p-1 text-muted-foreground hover:bg-hover hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {running && (
                      <div className="h-0.5 overflow-hidden bg-track">
                        <div className="h-full w-1/3 animate-[k-indeterminate_1.2s_ease-in-out_infinite] rounded-full bg-primary" />
                      </div>
                    )}

                    {item.status === "failed" && (
                      <div className="border-t border-destructive/15 bg-destructive/[0.04] px-3 py-2">
                        <p className="text-2xs font-medium text-destructive">
                          {plural(item.errors.length, "issue")} found · fix the file and drop it again
                        </p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-2xs text-body">
                          {errors.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                        {item.errors.length > 3 && (
                          <button type="button" onClick={() => toggle(item.id)} className="mt-1 inline-flex items-center gap-1 text-2xs font-medium text-primary-text">
                            {open ? "Show less" : `Show all ${item.errors.length} issues`}
                            <ChevronDown className={cn("h-3 w-3 transition-transform duration-turn", open && "rotate-180")} />
                          </button>
                        )}
                      </div>
                    )}

                    {item.status === "applied" && item.result && (
                      <div className="flex items-center gap-1.5 border-t border-success/15 bg-success/[0.05] px-3 py-2 text-2xs text-body">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                        {item.result.applied > 0 ? (
                          <span><span className="font-medium text-foreground">All {plural(item.result.applied, rowNoun)}</span> applied.</span>
                        ) : (
                          <span>Submitted. We'll email you once it's applied.</span>
                        )}
                      </div>
                    )}

                    {item.status === "conflicts" && item.result && conflicts && (
                      <div className="border-t border-warning/20 bg-warning/[0.05] px-3 py-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <p className="text-2xs text-body">
                            <span className="font-medium text-foreground">{plural(item.result.applied, rowNoun)} applied</span>
                            {" · "}
                            <span className="font-medium text-warning">{plural(conflicts.rows.length, "conflict")}</span> to fix
                          </p>
                          <button
                            type="button"
                            onClick={() => (onDownloadReport ? onDownloadReport(item) : toast.success("Conflict report download started"))}
                            className="ml-auto inline-flex items-center gap-1 text-2xs font-medium text-primary-text hover:underline"
                          >
                            <Download className="h-3 w-3" />
                            Download report
                          </button>
                        </div>
                        <div className="mt-2 overflow-hidden rounded-md border border-border bg-card">
                          <Table variant="secondary">
                            <TableHeader>
                              <TableRow className="hover:bg-transparent">{conflicts.columns.map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow>
                            </TableHeader>
                            <TableBody>
                              {shownConflicts.map((r, i) => (
                                <TableRow key={i}>
                                  {r.map((cell, j) => <TableCell key={j} className={cn(j === r.length - 1 ? "whitespace-normal text-body" : "text-foreground")}>{cell}</TableCell>)}
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                        {conflicts.rows.length > 3 && (
                          <button type="button" onClick={() => toggle(item.id)} className="mt-1 inline-flex items-center gap-1 text-2xs font-medium text-primary-text">
                            {open ? "Show less" : `Show all ${conflicts.rows.length} conflicts`}
                            <ChevronDown className={cn("h-3 w-3 transition-transform duration-turn", open && "rotate-180")} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border px-6 py-3">
          {/* prototype-only, like onboarding's: pick how the next upload ends */}
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs text-muted-foreground hover:bg-hover hover:text-foreground" disabled={busy}>
              {simulate === "auto" ? "Simulate" : `Simulating: ${SIMULATE_LABEL[simulate].toLowerCase()}`} <ChevronDown className="h-3 w-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              <DropdownMenuLabel className="text-2xs">Prototype: how should the next upload end?</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={simulate} onValueChange={(v) => setSimulate(v as Simulate)}>
                {(Object.keys(SIMULATE_LABEL) as Simulate[]).map((k) => (
                  <DropdownMenuRadioItem key={k} value={k} className="text-xs">
                    {SIMULATE_LABEL[k]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="mr-auto" />
          {readyCount > 0 && <span className="text-xs text-muted-foreground">{plural(readyCount, "file")} ready to upload</span>}
          <Button variant="text" size="sm" onClick={close} disabled={busy}>
            {run?.phase === "done" ? "Close" : "Cancel"}
          </Button>
          <Button size="sm" onClick={uploadAll} disabled={readyCount === 0 || busy}>
            {busy ? (run?.phase === "processing" ? "Processing…" : "Uploading…") : "Upload"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
