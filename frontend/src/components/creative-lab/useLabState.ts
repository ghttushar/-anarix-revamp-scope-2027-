import { useCallback, useEffect, useRef, useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { researchFor } from "@/data/mockCreativeLab";
import type { GeneratedAsset, SellerFact, SlotPlan } from "@/types/creativeLab";

export type Quality = "standard" | "high";
export type LabPhase = "plan" | "review" | "live" | "measure";
/** Where a product is in the work: the Stage filter and the studio lanes. */
export type LabStage = "to-plan" | "rendering" | "review" | "live-wait" | "measuring" | "done";
export type Verdict = "keep" | "rollback";

/** How long Measure collects before it gives a verdict. */
export const MEASURE_DAYS = 14;
const DAY = 864e5;
export const todayIso = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString().slice(0, 10);
/** Whole days the new images have been live (0 on the day they go live). */
export const daysLive = (liveDate: string | null) => (liveDate ? Math.max(0, Math.floor((Date.now() - new Date(liveDate + "T00:00:00").getTime()) / DAY)) : 0);
export type Fact = SellerFact & { excluded?: boolean };

/** The slot that fails on its first render, so the per-image retry can be seen (mock). */
const FLAKY_SLOT_INDEX = 2;

const keyOf = (productId: string) => `creative-lab:${productId}`;

const readyAsset = (slotId: string, approved: boolean): GeneratedAsset => ({
  slotId, state: "ready", approval: approved ? "approved" : "needs-review", risk: "low",
  riskNote: "Composition and crop checked at search-thumbnail size.", versions: [{ v: 1, note: "First render", at: "2026-12-10T10:20:00.000Z" }],
});

/** Four products start part-way through, so every stage and lane has something in it (mock). */
function seedFor(productId: string) {
  const slots = researchFor(productId)?.slots ?? [];
  const base = { phase: "plan" as LabPhase, planApproved: false, flaky: false, exported: [] as string[], assets: [] as GeneratedAsset[], liveDate: null as string | null, verdict: null as Verdict | null };
  const done = { planApproved: true, flaky: true, exported: slots.map((s) => s.id), assets: slots.map((s) => readyAsset(s.id, true)) };
  if (productId === "cat-004") return { ...base, phase: "review" as LabPhase, planApproved: true, flaky: true, assets: slots.map((s) => readyAsset(s.id, false)) };
  if (productId === "cat-006") return { ...base, ...done, phase: "live" as LabPhase };
  if (productId === "cat-008") return { ...base, ...done, phase: "measure" as LabPhase, liveDate: daysAgo(5) };
  if (productId === "cat-005") return { ...base, ...done, phase: "measure" as LabPhase, liveDate: daysAgo(24), verdict: "keep" as Verdict };
  return base;
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(`anx:view:${key}`);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

/** Where a product is in the work, read straight from the saved workspace state. */
export function readLabStage(productId: string): LabStage {
  const seed = seedFor(productId);
  const k = keyOf(productId);
  if (readStored<Verdict | null>(`${k}:verdict`, seed.verdict)) return "done";
  if (readStored<string | null>(`${k}:liveDate`, seed.liveDate)) return "measuring";
  if (readStored<string[]>(`${k}:exported`, seed.exported).length) return "live-wait";
  const assets = readStored<GeneratedAsset[]>(`${k}:assets`, seed.assets);
  if (assets.some((a) => a.state === "rendering" || a.state === "queued")) return "rendering";
  if (readStored<boolean>(`${k}:planApproved`, seed.planApproved)) return "review";
  return "to-plan";
}

/** What the studio home needs about a product beyond its stage. */
export function readLabSummary(productId: string) {
  const seed = seedFor(productId);
  const k = keyOf(productId);
  const assets = readStored<GeneratedAsset[]>(`${k}:assets`, seed.assets);
  const liveDate = readStored<string | null>(`${k}:liveDate`, seed.liveDate);
  return {
    stage: readLabStage(productId),
    toReview: assets.filter((a) => a.state === "ready" && a.approval === "needs-review").length,
    rendering: assets.filter((a) => a.state === "rendering" || a.state === "queued").length,
    total: assets.length,
    exported: readStored<string[]>(`${k}:exported`, seed.exported).length,
    liveDate,
    day: daysLive(liveDate),
    verdict: readStored<Verdict | null>(`${k}:verdict`, seed.verdict),
    iteration: readStored<number>(`${k}:iteration`, 1),
  };
}

/** Everything one product's Creative Lab work keeps between visits, plus the (mock) render queue. */
export function useLabState(productId: string, onChange?: () => void) {
  const res = researchFor(productId);
  const k = keyOf(productId);
  const seed = useRef(seedFor(productId)).current;

  const [phase, setPhase] = usePersistentState<LabPhase>(`${k}:phase`, seed.phase);
  const [slots, setSlots] = usePersistentState<SlotPlan[]>(`${k}:slots`, () => res?.slots ?? []);
  const [selected, setSelected] = usePersistentState<string[]>(`${k}:render`, () => (res?.slots ?? []).map((s) => s.id));
  const [facts, setFacts] = usePersistentState<Fact[]>(`${k}:facts`, () => res?.facts ?? []);
  const [quality, setQuality] = usePersistentState<Quality>(`${k}:quality`, "high");
  const [planApproved, setPlanApproved] = usePersistentState(`${k}:planApproved`, seed.planApproved);
  const [assets, setAssets] = usePersistentState<GeneratedAsset[]>(`${k}:assets`, seed.assets);
  const [exported, setExported] = usePersistentState<string[]>(`${k}:exported`, seed.exported);
  const [flakyUsed, setFlakyUsed] = usePersistentState(`${k}:flaky`, seed.flaky);
  const [liveDate, setLiveDate] = usePersistentState<string | null>(`${k}:liveDate`, seed.liveDate);
  const [verdict, setVerdict] = usePersistentState<Verdict | null>(`${k}:verdict`, seed.verdict);
  const [iteration, setIteration] = usePersistentState(`${k}:iteration`, 1);
  // Go live: the user confirms the upload and the day it went live (not kept between visits).
  const [uploaded, setUploaded] = useState(false);
  const [liveDraft, setLiveDraft] = useState(todayIso);

  // A render interrupted by leaving comes back as a failure to retry, never a stuck spinner.
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;
    setAssets((prev) => prev.map((a) => (a.state === "rendering" || a.state === "queued" ? { ...a, state: "failed", riskNote: "Interrupted. Retry this image." } : a)));
  }, [setAssets]);

  // Tell the list when the stage may have moved (after the state above has been saved).
  useEffect(() => { onChange?.(); }, [planApproved, exported.length, liveDate, verdict, assets, onChange]);

  const generating = assets.some((a) => a.state === "rendering" || a.state === "queued");
  useLeaveGuard(generating, "Images are still rendering. Leave anyway? Unfinished images can be retried later.");

  const renderOne = useCallback(
    async (slotId: string, attempt: "first" | "retry" | "regenerate") => {
      setAssets((prev) => prev.map((a) => (a.slotId === slotId ? { ...a, state: "rendering" } : a)));
      const index = slots.findIndex((s) => s.id === slotId);
      const shouldFail = attempt === "first" && index === FLAKY_SLOT_INDEX && !flakyUsed;
      await mockRequest(undefined, 900 + Math.max(0, index) * 450);
      if (shouldFail) {
        setFlakyUsed(true);
        setAssets((prev) => prev.map((a) => (a.slotId === slotId ? { ...a, state: "failed", riskNote: "The image service timed out. Retry just this one." } : a)));
        return;
      }
      setAssets((prev) =>
        prev.map((a) => {
          if (a.slotId !== slotId) return a;
          const v = attempt === "first" ? 1 : (a.versions.at(-1)?.v ?? 0) + 1;
          const note = attempt === "regenerate" ? (a.feedback ? `Regenerated: ${a.feedback}` : "Regenerated") : attempt === "retry" ? "Retried after a timeout" : "First render";
          const slot = slots.find((s) => s.id === slotId);
          const medium = slot?.title.toLowerCase().includes("box") || slot?.title.toLowerCase().includes("charges");
          return {
            ...a,
            state: "ready",
            approval: "needs-review",
            risk: medium ? "medium" : "low",
            riskNote: medium ? "Check every pictured item matches this variation." : "Composition and crop checked at thumbnail size.",
            versions: attempt === "first" && a.versions.length ? a.versions : [...a.versions, { v, note, at: new Date().toISOString() }],
            feedback: attempt === "regenerate" ? undefined : a.feedback,
          };
        }),
      );
    },
    [slots, flakyUsed, setAssets, setFlakyUsed],
  );

  const generate = async () => {
    const ids = slots.filter((s) => selected.includes(s.id)).map((s) => s.id);
    setPlanApproved(true);
    setAssets((prev) => [
      ...prev.filter((a) => !ids.includes(a.slotId)),
      ...ids.map((slotId): GeneratedAsset => ({ slotId, state: "queued", approval: "needs-review", risk: "low", riskNote: "", versions: [] })),
    ]);
    setPhase("review");
    toast.info(`Rendering ${ids.length} image${ids.length === 1 ? "" : "s"}`);
    await Promise.all(ids.map((id) => renderOne(id, "first")));
  };

  const markLive = () => {
    setLiveDate(liveDraft);
    setPhase("measure");
    toast.success("Marked as live", { description: `Measuring ${MEASURE_DAYS} days from ${new Date(liveDraft + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}.` });
  };

  /** Start the next version: the last plan stays as the starting point; renders, export and results start fresh. */
  const nextVersion = () => {
    const next = iteration + 1;
    setIteration(next);
    setPlanApproved(false);
    setAssets([]);
    setExported([]);
    setLiveDate(null);
    setVerdict(null);
    setUploaded(false);
    setPhase("plan");
    toast.info(`Version ${next} started`, { description: "Your last plan is filled in. Change what didn't work, then generate." });
  };

  return {
    liveDate, verdict, setVerdict, iteration, uploaded, setUploaded, liveDraft, setLiveDraft, markLive, nextVersion,
    res, phase, setPhase, slots, setSlots, selected, setSelected, facts, setFacts, quality, setQuality,
    planApproved, editPlan: () => setPlanApproved(false), assets, setAssets, exported,
    markExported: (ids: string[]) => setExported((prev) => Array.from(new Set([...prev, ...ids]))),
    generating, generate, retry: (id: string) => renderOne(id, "retry"), regenerate: (id: string) => renderOne(id, "regenerate"),
  };
}

export type LabState = ReturnType<typeof useLabState>;

/** Mark a product live from outside its workspace (the studio's "Waiting to go live" lane): live from today. */
export function markLiveToday(productId: string) {
  const k = keyOf(productId);
  try {
    sessionStorage.setItem(`anx:view:${k}:liveDate`, JSON.stringify(todayIso()));
    sessionStorage.setItem(`anx:view:${k}:phase`, JSON.stringify("measure"));
  } catch {
    /* storage blocked: the workspace's own Mark as live still works */
  }
}
