/**
 * Day Parting › Scheduled Jobs mock data: the jobs a schedule ran (one when its hour window opens, one when it closes)
 * and the keywords / targets each job changed. Deterministic (seeded), so a job always shows the same rows.
 */
import type { DayPartingSchedule } from "@/types/dayparting";
import { hash, rng, pick } from "./mockRuleHistory";

export type JobStatus = "success" | "partial" | "failed";
/** apply: the window opened (bids moved); revert: it closed (bids back to their original value). */
export type JobKind = "apply" | "revert";

export interface DaypartingJob {
  id: string;
  scheduleId: string;
  title: string;
  kind: JobKind;
  jobType: string;
  campaigns: string[];
  status: JobStatus;
  createdAt: Date;
  updatedAt: Date;
  triggeredAt: Date;
}

export interface JobEntity {
  /** Keyword text, or the target's ID. */
  name: string;
  adGroupId: string;
  campaignId: string;
  campaign: string;
  liveBid: number;
  originalBid: number;
  /** null: the change failed (or the job paused the ad, which has no bid). */
  updatedBid: number | null;
  failed: boolean;
}

const DAY = 86400000;
const NOW = new Date();

/** Contiguous hour runs, e.g. [22,23,0,1] → [[22,2]] ([start, length]); wraps past midnight. */
export function hourRuns(hours: number[]): [number, number][] {
  const set = new Set(hours);
  if (set.size === 24) return [[0, 24]];
  const runs: [number, number][] = [];
  for (let h = 0; h < 24; h++) {
    if (!set.has(h) || set.has((h + 23) % 24)) continue;
    let len = 0;
    while (set.has((h + len) % 24) && len < 24) len++;
    runs.push([h, len]);
  }
  return runs;
}
const hh = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;
/** "22:00–02:00 · 11:00–14:00", or "All day". */
export const hoursLabel = (hours: number[]) => {
  const runs = hourRuns(hours);
  if (runs.length === 1 && runs[0][1] === 24) return "All day";
  return runs.map(([s, l]) => `${hh(s)}–${hh(s + l)}`).join(" · ");
};

/** "+20%", "−35%", or "Pause". */
export const bidAdjustmentLabel = (s: DayPartingSchedule) =>
  s.actionType === "pause" ? "Pause" : s.budgetModifier ? `${s.budgetModifier > 0 ? "+" : "−"}${Math.abs(s.budgetModifier)}%` : "—";

const jobTypeFor = (s: DayPartingSchedule, kind: JobKind) =>
  s.actionType === "pause" ? (kind === "apply" ? "Pause ads" : "Resume ads") : kind === "apply" ? `Apply ${bidAdjustmentLabel(s)} bids` : "Revert to original bids";

const jobCache = new Map<string, DaypartingJob[]>();

/**
 * Every job a schedule ran, newest first: on each scheduled day, one job when a window opens and one when it closes.
 * Drafts never ran; a paused schedule stops at its last update; a completed one at its end date. Capped at the last
 * 45 days.
 */
export function jobsForSchedule(s: DayPartingSchedule): DaypartingJob[] {
  const cached = jobCache.get(s.id);
  if (cached) return cached;
  const jobs: DaypartingJob[] = [];
  if (s.status !== "draft") {
    const r = rng(hash(s.id));
    const endAt = s.status === "active" ? NOW : s.status === "completed" && s.endDate ? new Date(`${s.endDate}T23:59:00`) : new Date(s.updatedAt);
    const start = new Date(`${s.startDate}T00:00:00`);
    const from = new Date(Math.max(start.getTime(), endAt.getTime() - 45 * DAY));
    const runs = hourRuns(s.hours);
    let n = 0;
    for (let d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); d <= endAt; d = new Date(d.getTime() + DAY)) {
      if (!s.daysOfWeek.includes(d.getDay())) continue;
      for (const [startH, len] of runs) {
        const edges: [JobKind, number][] = len === 24 ? [["apply", 0]] : [["apply", startH], ["revert", startH + len]];
        for (const [kind, h] of edges) {
          const at = new Date(d.getTime() + h * 3600000);
          if (at > endAt || at < from) continue;
          const roll = r();
          const status: JobStatus = roll < 0.06 ? "failed" : roll < 0.18 ? "partial" : "success";
          const queued = 20 + Math.floor(r() * 90);
          n++;
          jobs.push({
            id: `DPJ-${(Math.abs(hash(s.id)) % 900) + 100}-${String(n).padStart(4, "0")}`,
            scheduleId: s.id,
            title: `${s.name} · ${kind === "apply" ? "window opens" : "window closes"}`,
            kind,
            jobType: jobTypeFor(s, kind),
            campaigns: s.campaignNames,
            status,
            createdAt: new Date(at.getTime() - queued * 1000),
            triggeredAt: at,
            updatedAt: new Date(at.getTime() + (8 + Math.floor(r() * 50)) * 1000),
          });
        }
      }
    }
  }
  jobs.sort((a, b) => b.triggeredAt.getTime() - a.triggeredAt.getTime());
  jobCache.set(s.id, jobs);
  return jobs;
}

const KEYWORDS = [
  "memory foam mattress", "queen mattress", "hybrid mattress king", "mattress in a box", "cooling gel mattress",
  "firm mattress twin", "napqueen mattress", "full size mattress", "mattress topper", "bed in a box queen",
  "cheap mattress", "best mattress 2026", "pillow top mattress", "kids mattress", "rv mattress",
];
const adGroupId = (campaign: string, i: number) => `${(Math.abs(hash(campaign)) % 9000) + 1000}${String(i).padStart(4, "0")}`;
const campaignId = (campaign: string) => `${(Math.abs(hash(campaign + "#")) % 900000000) + 100000000}`;

/** The keywords and targets a job changed. */
export function entitiesForJob(job: DaypartingJob, s: DayPartingSchedule): { keywords: JobEntity[]; targets: JobEntity[] } {
  const r = rng(hash(job.id));
  const mod = s.budgetModifier ?? 0;
  const make = (kind: "keyword" | "target", count: number): JobEntity[] =>
    Array.from({ length: count }, (_, i) => {
      const campaign = pick(r, job.campaigns);
      const original = Math.round((0.35 + r() * 2.2) * 100) / 100;
      const adjusted = Math.max(0.02, Math.round(original * (1 + mod / 100) * 100) / 100);
      const failed = job.status === "failed" || (job.status === "partial" && r() < 0.18);
      const updated = s.actionType === "pause" || failed ? null : job.kind === "apply" ? adjusted : original;
      // The live bid now: still adjusted if this window is open, back to original once it closed (a little drift).
      const live = Math.round((job.kind === "apply" && !failed ? adjusted : original) * (0.97 + r() * 0.06) * 100) / 100;
      return {
        name: kind === "keyword" ? pick(r, KEYWORDS) : `${(Math.abs(hash(job.id + i)) % 90000000000) + 10000000000}`,
        adGroupId: adGroupId(campaign, Math.floor(r() * 6)),
        campaignId: campaignId(campaign),
        campaign,
        liveBid: live,
        originalBid: original,
        updatedBid: updated,
        failed,
      };
    });
  return { keywords: make("keyword", 6 + Math.floor(r() * 28)), targets: make("target", Math.floor(r() * 16)) };
}
