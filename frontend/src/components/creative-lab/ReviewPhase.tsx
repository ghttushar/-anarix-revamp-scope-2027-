import { useEffect, useState } from "react";
import { AlertTriangle, Check, Clock, Loader2, MessageSquare, RefreshCw, RotateCcw, ShieldCheck, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import motion from "@legacy/app/components/signals/alerts/motion.module.scss";
import type { CatalogProduct } from "@/types/catalog";
import type { GeneratedAsset, SlotPlan } from "@/types/creativeLab";
import type { LabState } from "./useLabState";
import { SlotImage, SourceChip } from "./shared";
import { cn } from "@/lib/utils";

const FEEDBACK_REASONS = ["Product detail is wrong", "Claim isn't supported", "Text is hard to read", "Composition or crop", "Doesn't answer the question"];

/** Review: one gallery that renders, fails, retries and gets approved in place. Click a tile to compare it with the live image. */
export function ReviewPhase({ lab, product, isWalmart }: { lab: LabState; product: CatalogProduct; isWalmart: boolean }) {
  const { slots, assets, setAssets, exported } = lab;
  const [focusId, setFocusId] = useState<string | null>(null);
  const tiles = slots.map((s, i) => ({ slot: s, index: i, asset: assets.find((a) => a.slotId === s.id) })).filter((t): t is { slot: SlotPlan; index: number; asset: GeneratedAsset } => !!t.asset);
  const ready = tiles.filter((t) => t.asset.state === "ready").length;
  const failed = tiles.filter((t) => t.asset.state === "failed").length;
  const running = tiles.length - ready - failed;
  const approved = tiles.filter((t) => t.asset.approval === "approved" && t.asset.state === "ready").length;
  const risky = tiles.filter((t) => t.asset.state === "ready" && t.asset.risk === "medium");
  const focus = tiles.find((t) => t.slot.id === focusId);

  const setApproval = (id: string, approval: GeneratedAsset["approval"], feedback?: string) =>
    setAssets((prev) => prev.map((a) => (a.slotId === id ? { ...a, approval, feedback: feedback ?? a.feedback } : a)));

  // Ready, low-risk and untouched: the ones "Approve all" can safely take in one go.
  const passed = tiles.filter((t) => t.asset.state === "ready" && t.asset.risk === "low" && t.asset.approval === "needs-review" && !exported.includes(t.slot.id));
  const approveAll = () => {
    const ids = passed.map((t) => t.slot.id);
    setAssets((prev) => prev.map((a) => (ids.includes(a.slotId) ? { ...a, approval: "approved" } : a)));
  };

  // In the comparison: A approves, R regenerates, ← / → step through the ready images.
  useEffect(() => {
    if (!focus || focus.asset.state !== "ready") return;
    const readyIds = tiles.filter((t) => t.asset.state === "ready").map((t) => t.slot.id);
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (el && (el.closest("input, textarea, select, [contenteditable=true]") || el.closest("[role=dialog]")))) return;
      const k = e.key.toLowerCase();
      if (k === "a" && !exported.includes(focus.slot.id)) { e.preventDefault(); setApproval(focus.slot.id, focus.asset.approval === "approved" ? "needs-review" : "approved"); }
      else if (k === "r" && !exported.includes(focus.slot.id)) { e.preventDefault(); lab.regenerate(focus.slot.id); }
      else if (k === "arrowright" || k === "arrowleft") {
        e.preventDefault();
        const i = readyIds.indexOf(focus.slot.id);
        const next = readyIds[(i + (k === "arrowright" ? 1 : readyIds.length - 1)) % readyIds.length];
        if (next) setFocusId(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.slot.id, focus?.asset.state, focus?.asset.approval, tiles.length, exported]);

  return (
    <div className="flex flex-col gap-[18px]">
      <section className="overflow-hidden rounded-lg border border-border">
        <header className="flex flex-wrap items-center gap-2.5 border-b border-muted px-3.5 py-3">
          <span className="text-xs font-semibold text-foreground">Images</span>
          <span className="text-2xs text-muted-foreground">
            {running ? `Rendering ${running} of ${tiles.length}…` : `${approved} of ${ready} approved`}
            {failed > 0 && <span className="text-destructive-text"> · {failed} failed</span>}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {passed.length > 0 && !running && (
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={approveAll}>
                <Check className="h-3 w-3" aria-hidden /> Approve {passed.length} that passed checks
              </Button>
            )}
            <ChecksChip risky={risky.map((t) => t.slot.slot)} isWalmart={isWalmart} />
          </div>
        </header>
        {running > 0 && (
          <div className="h-0.5 bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={tiles.length} aria-valuenow={tiles.length - running}>
            <div className="h-full bg-primary transition-all duration-500" style={{ width: `${((tiles.length - running) / tiles.length) * 100}%` }} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 p-3.5 sm:grid-cols-3 2xl:grid-cols-4">
          {tiles.map((t) => (
            <Tile
              key={t.slot.id}
              {...t}
              image={product.image}
              focused={focusId === t.slot.id}
              exported={exported.includes(t.slot.id)}
              onFocus={() => setFocusId(focusId === t.slot.id ? null : t.slot.id)}
              onApprove={() => setApproval(t.slot.id, t.asset.approval === "approved" ? "needs-review" : "approved")}
              onFeedback={(text) => setApproval(t.slot.id, "changes-requested", text)}
              onRegenerate={() => lab.regenerate(t.slot.id)}
              onRetry={() => lab.retry(t.slot.id)}
            />
          ))}
        </div>
      </section>

      {focus && focus.asset.state === "ready" && (
        <section className={cn(motion.contentFadeIn, "overflow-hidden rounded-lg border border-border")}>
          <header className="flex items-center gap-2 border-b border-muted px-3.5 py-3">
            <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", focus.slot.slot === "MAIN" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>{focus.slot.slot}</span>
            <span className="truncate text-xs font-semibold text-foreground">{focus.slot.title}</span>
            <span className="ml-auto hidden items-center gap-1 text-2xs text-faint md:flex" aria-label="Keyboard: A approves, R regenerates, arrows step through">
              <kbd className="rounded border border-border px-1 font-sans">A</kbd> approve <kbd className="ml-1 rounded border border-border px-1 font-sans">R</kbd> regenerate <kbd className="ml-1 rounded border border-border px-1 font-sans">←</kbd><kbd className="rounded border border-border px-1 font-sans">→</kbd> next
            </span>
            <button type="button" onClick={() => setFocusId(null)} aria-label="Close comparison" className=" rounded p-1 text-faint hover:bg-hover hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
          </header>
          <div className="grid grid-cols-1 gap-4 p-3.5 md:grid-cols-[1fr_1fr_200px]">
            <figure>
              <SlotImage src={product.image} slot={focus.slot.slot} index={focus.index + 2} state="original" className="ring-1 ring-border" />
              <figcaption className="mt-1.5 text-center text-2xs text-muted-foreground">Live now</figcaption>
            </figure>
            <figure>
              <SlotImage src={product.image} slot={focus.slot.slot} index={focus.index} className="ring-1 ring-primary/40" />
              <figcaption className="mt-1.5 text-center text-2xs text-muted-foreground">New · v{focus.asset.versions.at(-1)?.v ?? 1}</figcaption>
            </figure>
            <div className="space-y-3 text-2xs">
              <div>
                <div className="font-semibold uppercase tracking-[0.08em] text-faint">Check</div>
                <p className={cn("mt-1", focus.asset.risk === "medium" ? "text-foreground" : "text-muted-foreground")}>{focus.asset.riskNote}</p>
              </div>
              {focus.asset.feedback && (
                <div>
                  <div className="font-semibold uppercase tracking-[0.08em] text-faint">Your feedback</div>
                  <p className="mt-1 text-foreground">{focus.asset.feedback}</p>
                </div>
              )}
              <div>
                <div className="font-semibold uppercase tracking-[0.08em] text-faint">Versions</div>
                <ol className="mt-1 space-y-1">
                  {[...focus.asset.versions].reverse().map((v) => (
                    <li key={v.v} className="flex gap-1.5"><span className="font-semibold text-foreground">v{v.v}</span><span className="text-muted-foreground">{v.note}</span></li>
                  ))}
                </ol>
              </div>
              <div className="flex flex-wrap gap-1">{focus.slot.sources.map((s) => <SourceChip key={s.label} source={s} />)}</div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function ChecksChip({ risky, isWalmart }: { risky: string[]; isWalmart: boolean }) {
  const ok = risky.length === 0;
  const checks = [
    { ok: true, title: isWalmart ? "Main image on white, product only" : "MAIN on pure white, no text or badges" },
    { ok: true, title: "Every claim has a source" },
    ...(ok ? [{ ok: true, title: "Pictured items match the box" }] : risky.map((s) => ({ ok: false, title: `${s}: check pictured items match this variation` }))),
  ];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs font-medium", ok ? "bg-success-tint text-foreground" : "bg-warning-tint text-foreground")}>
          {ok ? <ShieldCheck className="h-3 w-3 text-success" aria-hidden /> : <AlertTriangle className="h-3 w-3 text-warning-graphic" aria-hidden />}
          {ok ? "3 checks passed" : `${risky.length} to check`}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.title} className="flex items-start gap-2 text-xs text-foreground">
              {c.ok ? <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-success" aria-hidden /> : <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-warning-graphic" aria-hidden />}
              {c.title}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function Tile({ slot, index, asset, image, focused, exported, onFocus, onApprove, onFeedback, onRegenerate, onRetry }: {
  slot: SlotPlan; index: number; asset: GeneratedAsset; image: string; focused: boolean; exported: boolean;
  onFocus: () => void; onApprove: () => void; onFeedback: (text: string) => void; onRegenerate: () => void; onRetry: () => void;
}) {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const ready = asset.state === "ready";
  const approved = ready && asset.approval === "approved";
  const changes = ready && asset.approval === "changes-requested";

  const submit = () => {
    onFeedback([...reasons, note.trim()].filter(Boolean).join(" · ") || "Changes requested");
    setFeedbackOpen(false);
    setReasons([]);
    setNote("");
  };

  return (
    <div className="min-w-0">
      <div
        className={cn(
          "group relative overflow-hidden rounded-md ring-1 transition-shadow",
          focused ? "ring-2 ring-primary" : approved ? "ring-success/60" : changes ? "ring-warning/60" : "ring-border",
        )}
      >
        {ready ? (
          <button type="button" onClick={onFocus} aria-label={`Compare ${slot.slot} with the live image`} className="block w-full">
            <SlotImage src={image} slot={slot.slot} index={index} className="rounded-none" />
          </button>
        ) : (
          <div className={cn("flex aspect-square flex-col items-center justify-center gap-2 text-center", asset.state === "failed" ? "bg-destructive-tint" : "animate-pulse bg-muted")}>
            {asset.state === "failed" ? <XCircle className="h-5 w-5 text-destructive" aria-hidden /> : asset.state === "rendering" ? <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden /> : <Clock className="h-5 w-5 text-faint" aria-hidden />}
            {asset.state === "failed" ? (
              <Button size="sm" variant="outline" className="h-7 gap-1 bg-card px-2 text-xs" onClick={onRetry}><RotateCcw className="h-3 w-3" aria-hidden /> Retry</Button>
            ) : (
              <span className="text-2xs text-muted-foreground">{asset.state === "rendering" ? "Rendering…" : "Queued"}</span>
            )}
          </div>
        )}
        <span className="absolute left-1.5 top-1.5 rounded bg-card/90 px-1 text-[10px] font-semibold text-foreground">{slot.slot}</span>
        {(approved || exported) && (
          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-success text-white" title={exported ? "Exported" : "Approved"}><Check className="h-3 w-3" aria-hidden /></span>
        )}

        {ready && !exported && (
          <div className={cn("absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 rounded-md bg-card/95 p-1 shadow-sm transition-opacity", feedbackOpen ? "opacity-100" : "opacity-0 focus-within:opacity-100 group-hover:opacity-100")}>
            <Button size="sm" variant={approved ? "outline" : "default"} className="h-7 flex-1 gap-1 px-2 text-xs" onClick={onApprove}>
              <Check className="h-3 w-3" aria-hidden /> {approved ? "Approved" : "Approve"}
            </Button>
            <Popover open={feedbackOpen} onOpenChange={setFeedbackOpen}>
              <PopoverTrigger asChild>
                <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Feedback" title="Feedback"><MessageSquare className="h-3 w-3" aria-hidden /></Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-3">
                <div className="text-xs font-semibold text-foreground">What should change?</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FEEDBACK_REASONS.map((r) => {
                    const on = reasons.includes(r);
                    return (
                      <button key={r} type="button" onClick={() => setReasons((p) => (on ? p.filter((x) => x !== r) : [...p, r]))} className={cn("rounded-md border px-2 py-1 text-2xs", on ? "border-primary bg-primary/10 text-primary-text" : "border-border text-muted-foreground hover:bg-hover")}>
                        {r}
                      </button>
                    );
                  })}
                </div>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything specific (optional)" className="mt-2 min-h-[56px] text-xs" />
                <div className="mt-2 flex justify-end gap-1.5">
                  <Button size="sm" variant="text" onClick={() => setFeedbackOpen(false)}>Cancel</Button>
                  <Button size="sm" onClick={submit} disabled={!reasons.length && !note.trim()}>Request changes</Button>
                </div>
              </PopoverContent>
            </Popover>
            <Button size="icon" variant="outline" className="h-7 w-7" onClick={onRegenerate} aria-label={changes ? "Regenerate with your feedback" : "Regenerate"} title={changes ? "Regenerate with your feedback" : "Regenerate"}>
              <RefreshCw className="h-3 w-3" aria-hidden />
            </Button>
          </div>
        )}
      </div>
      <div className="mt-1.5 truncate text-xs font-medium text-foreground">{slot.title || "Untitled image"}</div>
      <div className={cn("truncate text-2xs", asset.state === "failed" ? "text-destructive-text" : changes ? "text-foreground" : "text-faint")}>
        {asset.state === "failed" ? asset.riskNote : exported ? "Exported" : changes ? "Changes requested" : approved ? "Approved" : ready ? (asset.risk === "medium" ? "Check pictured items" : "Needs review") : " "}
      </div>
    </div>
  );
}
