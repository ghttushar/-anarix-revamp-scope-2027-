import { CampaignStatus } from "@/types/campaign";
import { ToneShape, type ToneShapeKind } from "@/components/status/ToneShape";
import { usePatterns } from "@/lib/colourMode";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface StatusBadgeProps {
  status: CampaignStatus;
  /** "pill" (default, compact tinted pill) or "mark": a dot and coloured label with no background, for meta lines. */
  variant?: "pill" | "mark";
  className?: string;
}

const markTone: Record<CampaignStatus, string> = {
  live: "text-success",
  paused: "text-muted-foreground",
  archived: "text-faint",
  scheduled: "text-primary-text",
  out_of_budget: "text-warning",
  completed: "text-muted-foreground",
};

const markShape: Record<CampaignStatus, ToneShapeKind> = { live: "positive", paused: "neutral", archived: "faint", scheduled: "primary", out_of_budget: "warning", completed: "positive" };

const statusConfig: Record<CampaignStatus, { 
  label: string; 
  className: string; 
  tooltip: string;
}> = {
  live: {
    label: "Live",
    className: "status-live",
    tooltip: "Campaign is actively running",
  },
  paused: {
    label: "Paused",
    className: "status-paused",
    tooltip: "Campaign paused by user",
  },
  archived: {
    label: "Archived",
    className: "status-archived",
    tooltip: "Permanently stopped",
  },
  scheduled: {
    label: "Scheduled",
    className: "status-scheduled",
    tooltip: "Campaign scheduled to start",
  },
  out_of_budget: {
    label: "Out of Budget",
    className: "status-out-of-budget",
    tooltip: "Daily budget exhausted",
  },
  completed: {
    label: "Completed",
    className: "status-completed",
    tooltip: "Campaign ended",
  },
};

export function StatusBadge({ status, variant = "pill", className }: StatusBadgeProps) {
  const config = statusConfig[status];
  const cues = usePatterns();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          data-shaped={(variant === "pill" && cues) || undefined}
          className={cn(
            variant === "pill"
              ? cn("k-status inline-flex h-[18px] items-center whitespace-nowrap rounded-full px-1.5 text-2xs font-medium leading-none", config.className)
              : cn("inline-flex items-center gap-1 whitespace-nowrap text-2xs font-medium leading-none", markTone[status]),
            className
          )}
        >
          {(variant === "mark" || cues) && <ToneShape tone={markShape[status]} />}
          {config.label}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p>{config.tooltip}</p>
      </TooltipContent>
    </Tooltip>
  );
}

/** What the seller set: running, paused or archived. */
export type RunState = "live" | "paused" | "archived";
/** What the marketplace reports about delivery, on top of the state: only shown when there is something to say. */
export type Delivery = "scheduled" | "out_of_budget" | "completed";

/**
 * A status splits into two things that used to share one label: the state the seller set (Live / Paused / Archived)
 * and the delivery note the marketplace adds (Scheduled / Out of budget / Ended) to a campaign that is still on.
 */
export function splitStatus(status: string): { state: RunState; delivery?: Delivery } {
  if (status === "paused" || status === "archived") return { state: status };
  if (status === "scheduled" || status === "out_of_budget" || status === "completed") return { state: "live", delivery: status };
  return { state: "live" };
}

export const STATE_LABEL: Record<RunState, string> = { live: "Live", paused: "Paused", archived: "Archived" };
export const DELIVERY_LABEL: Record<Delivery, string> = { scheduled: "Scheduled", out_of_budget: "Out of budget", completed: "Ended" };
const DELIVERY_TONE: Record<Delivery, string> = { scheduled: "text-primary-text", out_of_budget: "text-warning", completed: "text-muted-foreground" };
const DELIVERY_TIP: Record<Delivery, string> = {
  scheduled: "On, waiting for its start date",
  out_of_budget: "On, but today's budget is spent",
  completed: "On, but its end date has passed",
};

/** The state mark, then the delivery note when there is one: "● Live · Out of budget". For a name cell's meta line. */
export function StatusMarks({ status }: { status: string }) {
  const { state, delivery } = splitStatus(status);
  return (
    <>
      <StatusBadge status={state} variant="mark" />
      {delivery && (
        <>
          <span aria-hidden className="text-2xs leading-none text-faint">·</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className={cn("whitespace-nowrap text-2xs font-medium leading-none", DELIVERY_TONE[delivery])}>{DELIVERY_LABEL[delivery]}</span>
            </TooltipTrigger>
            <TooltipContent><p>{DELIVERY_TIP[delivery]}</p></TooltipContent>
          </Tooltip>
        </>
      )}
    </>
  );
}

/** A name cell's meta line, like Campaigns: the status marks, then any extra bits ("· B0XXXX · SKU"), all 11px. */
export function StatusLine({ status, extra }: { status: string; extra?: React.ReactNode[] }) {
  return (
    <div className="flex items-center gap-1.5 font-normal">
      <StatusMarks status={status} />
      {extra?.filter(Boolean).map((x, i) => (
        <span key={i} className="contents">
          <span aria-hidden className="text-2xs leading-none text-faint">·</span>
          <span className="whitespace-nowrap text-2xs leading-none text-muted-foreground">{x}</span>
        </span>
      ))}
    </div>
  );
}

/* ── Any status, clubbed under a row's name (rules, runs, schedules, members, invoices…) ─────────────────────── */

export type MarkTone = "positive" | "neutral" | "warning" | "danger" | "primary" | "faint";
const TONE_CLASS: Record<MarkTone, string> = {
  positive: "text-success",
  neutral: "text-muted-foreground",
  warning: "text-warning",
  danger: "text-destructive",
  primary: "text-primary-text",
  faint: "text-faint",
};

/** A sensible tone for a status word, so every table colours the same words the same way. */
export function toneOf(status: string): MarkTone {
  const s = status.toLowerCase().replace(/[\s-]+/g, "_");
  if (["active", "live", "enabled", "on", "success", "succeeded", "completed", "paid", "accepted", "ready", "done", "applied", "joined"].includes(s)) return "positive";
  if (["failed", "error", "rejected", "overdue", "cancelled_by_error", "expired"].includes(s)) return "danger";
  if (["partial", "pending", "running", "queued", "in_progress", "out_of_budget", "due", "invited", "processing"].includes(s)) return "warning";
  if (["draft", "scheduled", "new"].includes(s)) return "primary";
  if (["archived", "ended", "cancelled", "canceled", "off", "inactive", "removed"].includes(s)) return "faint";
  return "neutral";
}

const labelOf = (status: string) => {
  const t = status.replace(/_/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** "● Active": a status as a quiet coloured mark for a meta line. */
export function ToneMark({ status, label, tone, title }: { status: string; label?: string; tone?: MarkTone; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-2xs font-medium leading-none", TONE_CLASS[tone ?? toneOf(status)])}>
      <ToneShape tone={tone ?? toneOf(status)} />
      {label ?? labelOf(status)}
    </span>
  );
}

/**
 * The app's name cell: the name on top, its status (and any extras) on a quiet line under it — the same shape as
 * Campaign Manager's rows, for every table that used to give status a column of its own.
 */
export function NameCell({ name, status, statusLabel, tone, extra, below, className }: { name: React.ReactNode; status?: string; statusLabel?: string; tone?: MarkTone; extra?: React.ReactNode[]; /** A third line: tags, or more facts than the second line has room for. */ below?: React.ReactNode; className?: string }) {
  const bits = extra?.filter(Boolean) ?? [];
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="min-w-0 truncate">{name}</div>
      {(status || bits.length > 0) && (
        <div className="flex min-w-0 items-center gap-1.5 font-normal">
          {status && <ToneMark status={status} label={statusLabel} tone={tone} />}
          {bits.map((x, i) => (
            <span key={i} className="contents">
              {(status || i > 0) && <span aria-hidden className="shrink-0 text-2xs leading-none text-faint">·</span>}
              {/* the last fact gives way (an ellipsis) when the column is narrow, so the line never runs into the next one */}
              <span className={cn("whitespace-nowrap text-2xs text-muted-foreground", i === bits.length - 1 && typeof x === "string" ? "-my-0.5 min-w-0 truncate leading-4" : "shrink-0 leading-none")} title={typeof x === "string" ? x : undefined}>{x}</span>
            </span>
          ))}
        </div>
      )}
      {below}
    </div>
  );
}
