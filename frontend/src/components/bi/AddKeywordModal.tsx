import { useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { DisabledReason } from "@/components/kit/DisabledReason";
import { mockRequest } from "@/lib/mockApi";
import { exportCsv } from "@/lib/exportCsv";
import { cn } from "@/lib/utils";
import { COUNTRIES, parseKeywords, type TrackerChannel } from "@/data/mockBI";

interface AddKeywordModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The account's country: new keywords are tracked there. */
  region: string;
  onAdd: (add: { keywords: string[]; channels: TrackerChannel[]; country: string }) => void;
}

const CHANNELS: { value: TrackerChannel; label: string }[] = [
  { value: "amazon", label: "Amazon" },
  { value: "walmart", label: "Walmart" },
];

/**
 * Track one keyword or many at once: type them separated by commas (Enter turns them into chips), or upload a CSV of
 * keywords instead. Pick the marketplaces to track them on (both are only offered in the US, as in the old app).
 */
export function AddKeywordModal({ isOpen, onClose, region, onAdd }: AddKeywordModalProps) {
  const [text, setText] = useState("");
  const [chips, setChips] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [channels, setChannels] = useState<TrackerChannel[]>(["amazon", "walmart"]);
  const [note, setNote] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const usOnly = region === "US";
  const typing = chips.length > 0 || text.trim().length > 0;

  const reset = () => {
    setText("");
    setChips([]);
    setFile(null);
    setChannels(["amazon", "walmart"]);
    setNote(null);
  };
  const close = () => {
    if (saving) return;
    reset();
    onClose();
  };

  /** Turns the typed text into chips; whatever can't be a keyword stays in the box. */
  const commit = (raw = text): string[] => {
    if (!raw.trim()) return chips;
    const { valid, invalid } = parseKeywords(raw);
    const fresh = valid.filter((k) => !chips.includes(k));
    const next = [...chips, ...fresh];
    setChips(next);
    setText(invalid.join(", "));
    if (invalid.length) setNote({ tone: "error", text: `${invalid.length === 1 ? "This isn't" : "These aren't"} a valid keyword: use letters and numbers, at least 2 characters.` });
    else if (!fresh.length && valid.length) setNote({ tone: "info", text: "Already in the list." });
    else setNote(null);
    return next;
  };

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) {
      setNote({ tone: "error", text: "Upload a .csv file." });
      return;
    }
    setFile(f);
    setNote(null);
  };

  const toggleChannel = (c: TrackerChannel, on: boolean) => setChannels((prev) => (on ? [...new Set([...prev, c])] : prev.filter((x) => x !== c)));

  const pendingCount = chips.length + (text.trim() ? parseKeywords(text).valid.filter((k) => !chips.includes(k)).length : 0);
  const reason = !channels.length ? "Pick at least one marketplace" : !pendingCount && !file ? "Add a keyword, or upload a CSV" : null;

  const save = async () => {
    if (reason) return;
    setSaving(true);
    let keywords = file ? [] : commit();
    if (file) {
      const csv = await file.text();
      const lines = csv.split(/\r?\n/).slice(1).join(",");
      keywords = parseKeywords(lines).valid;
    }
    await mockRequest();
    setSaving(false);
    if (!keywords.length) {
      setNote({ tone: "error", text: "The file has no keywords under its header row." });
      return;
    }
    onAdd({ keywords, channels: usOnly ? channels : ["amazon"], country: region });
    reset();
    onClose();
  };

  const label = file ? "Track keywords" : pendingCount > 1 ? `Track ${pendingCount} keywords` : "Track keyword";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Track keywords</DialogTitle>
          <DialogDescription>
            Tracked in {COUNTRIES[region]?.name ?? region}. Rank and share of voice start filling in within a day.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          <fieldset className="space-y-2">
            <legend className="mb-2 text-xs font-medium text-foreground">Marketplaces</legend>
            <div className="flex gap-2">
              {CHANNELS.map((c) => {
                const on = channels.includes(c.value);
                const disabled = !usOnly && c.value !== "amazon";
                return (
                  <label
                    key={c.value}
                    className={cn(
                      "flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors",
                      on ? "border-primary/40 bg-selected" : "border-control-border hover:bg-hover",
                      disabled && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <Checkbox checked={on} disabled={disabled} onCheckedChange={(v) => toggleChannel(c.value, v === true)} />
                    <MarketplaceMark marketplace={c.value} size={14} />
                    {c.label}
                  </label>
                );
              })}
            </div>
            {!usOnly && <p className="text-2xs text-muted-foreground">Walmart tracking is available in the US only.</p>}
          </fieldset>

          <div className={cn("space-y-2 transition-opacity", file && "pointer-events-none opacity-50")}>
            <div className="flex items-center justify-between">
              <label htmlFor="kw-input" className="text-xs font-medium text-foreground">Keywords</label>
              {chips.length > 0 && (
                <button type="button" className="text-2xs text-muted-foreground hover:text-foreground" onClick={() => { setChips([]); setNote(null); }}>
                  Clear all
                </button>
              )}
            </div>
            <div className="rounded-md border border-control-border bg-card focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
              {chips.length > 0 && (
                <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto border-b border-border p-2" aria-label="Keywords to track">
                  {chips.map((k) => (
                    <span key={k} className="inline-flex h-6 items-center gap-1 rounded bg-control pl-2 pr-1 text-xs text-foreground">
                      {k}
                      <button type="button" aria-label={`Remove ${k}`} className="rounded p-0.5 text-muted-foreground hover:bg-hover hover:text-foreground" onClick={() => setChips((c) => c.filter((x) => x !== k))}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <textarea
                id="kw-input"
                rows={3}
                value={text}
                disabled={!!file}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    commit();
                  }
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData("text");
                  if (/[,\n]/.test(pasted)) {
                    e.preventDefault();
                    commit(`${text}${pasted}`);
                  }
                }}
                placeholder="memory foam mattress, queen mattress, mattress topper"
                className="block w-full resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground/70"
              />
            </div>
            <p className={cn("text-2xs", note?.tone === "error" ? "text-destructive" : "text-muted-foreground")}>
              {note?.text ?? <>Separate keywords with commas, then press <kbd className="rounded border border-border px-1">Enter</kbd> to add them.</>}
            </p>
          </div>

          <div className="flex items-center gap-3 text-2xs uppercase tracking-wider text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>

          <div className={cn("transition-opacity", typing && "pointer-events-none opacity-50")}>
            {file ? (
              <div className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-2.5">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
                <span className="text-2xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</span>
                <button type="button" aria-label="Remove file" className="rounded p-1 text-muted-foreground hover:bg-hover hover:text-foreground" onClick={() => setFile(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={typing}
                onClick={() => fileInput.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); pickFile(e.dataTransfer.files[0]); }}
                className={cn(
                  "flex w-full flex-col items-center gap-1 rounded-md border border-dashed px-4 py-5 text-center transition-colors",
                  dragOver ? "border-primary/50 bg-selected" : "border-control-border hover:bg-hover",
                )}
              >
                <Upload className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-foreground">Upload a CSV of keywords</span>
                <span className="text-2xs text-muted-foreground">Drop it here or click to browse · one keyword per row</span>
              </button>
            )}
            <input ref={fileInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
            <button
              type="button"
              className="mt-2 text-2xs text-primary-text hover:underline"
              onClick={() => exportCsv("keyword-tracker-template.csv", ["Keyword"], [["memory foam mattress"], ["queen mattress"]], "template rows")}
            >
              Download the template
            </button>
          </div>
        </div>

        <DialogFooter className="items-center">
          <DisabledReason id="kw-why" reason={reason} className="mr-auto" />
          <Button variant="text" onClick={close} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={!!reason || saving} aria-describedby={reason ? "kw-why" : undefined}>
            {saving ? "Tracking…" : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
