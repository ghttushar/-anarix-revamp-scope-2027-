import { useState, type ReactNode } from "react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Checkbox } from "@/components/ui/checkbox";
import { ToneMark } from "@/components/status/StatusBadge";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead, sortData, getSortHandler } from "@/components/tables/SortableTableHead";
import { bidAdjustmentLabel, hoursLabel } from "@/data/mockDaypartingJobs";
import { cn } from "@/lib/utils";
import type { DayPartingSchedule } from "@/types/dayparting";

/*
  Day Parting › Scheduled Jobs, layer 1: every schedule. Its name opens layer 2 (the jobs it ran). Columns: Job Status,
  Rule Name, Selected Campaigns, Date Created, Date Range, Recurrence, Hours of Day, Bid Adjustment. Pausing, resuming
  and deleting happen in edit mode, as bulk actions on the ticked schedules (the tick column shows only then).
*/

const REPEAT: Record<DayPartingSchedule["repeatType"], string> = { daily: "Daily", weekly: "Weekly", custom: "Custom", once: "Once" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUS_ORDER: Record<DayPartingSchedule["status"], number> = { active: 0, paused: 1, draft: 2, completed: 3 };

export const daysLabel = (days: number[]) =>
  days.length === 7 ? "Every day" : days.length === 5 && !days.includes(0) && !days.includes(6) ? "Weekdays" : days.length === 2 && days.includes(0) && days.includes(6) ? "Weekends" : days.map((d) => DAYS[d]).join(", ");
export const recurrenceLabel = (s: DayPartingSchedule) => (s.repeatType === "daily" && s.daysOfWeek.length === 7 ? "Daily" : `${REPEAT[s.repeatType]} · ${daysLabel(s.daysOfWeek)}`);
export const dateRangeLabel = (s: DayPartingSchedule) =>
  `${format(new Date(`${s.startDate}T00:00:00`), "MMM dd, yyyy")} – ${s.endDate ? format(new Date(`${s.endDate}T00:00:00`), "MMM dd, yyyy") : "no end date"}`;
export const statusLabel = (s: DayPartingSchedule["status"]) => s.charAt(0).toUpperCase() + s.slice(1);

/** "+20%" in jade, "−35%" in crimson, "Pause" quiet. */
export function BidAdjustment({ schedule }: { schedule: DayPartingSchedule }) {
  const mod = schedule.budgetModifier ?? 0;
  return (
    <span className={cn("font-medium tabular-nums", schedule.actionType === "pause" ? "text-muted-foreground" : mod > 0 ? "text-positive-600" : mod < 0 ? "text-danger-500" : "text-foreground")}>
      {bidAdjustmentLabel(schedule)}
    </span>
  );
}

/** First campaign + "+n" (all of them in the tooltip). */
export function CampaignList({ names, className }: { names: string[]; className?: string }) {
  return (
    <span className={cn("flex max-w-[260px] items-center gap-1.5", className)} title={names.join("\n")}>
      <span className="truncate text-foreground">{names[0] ?? "—"}</span>
      {names.length > 1 && <span className="shrink-0 rounded bg-hover px-1.5 py-px text-2xs font-medium tabular-nums text-primary-text">+{names.length - 1}</span>}
    </span>
  );
}

/** A value of two or more parts, one per line, so its column stays narrow. More than two parts end in "+n" (all in the tooltip). */
function Stacked({ parts, title }: { parts: string[]; title: string }) {
  return (
    <span className="flex flex-col leading-[1.15rem]" title={title}>
      <span>{parts[0]}</span>
      {parts.length > 1 && <span>{parts[1]}{parts.length > 2 && <span className="text-muted-foreground"> +{parts.length - 2}</span>}</span>}
    </span>
  );
}

interface Props {
  schedules: DayPartingSchedule[];
  /** Edit mode: a tick column shows first. */
  editing?: boolean;
  ticked?: Set<string>;
  onTick?: (ids: string[], on: boolean) => void;
  empty?: ReactNode;
}

export function ScheduledJobsTable({ schedules, editing = false, ticked, onTick, empty }: Props) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const onSort = getSortHandler(sortField, setSortField, sortDirection, setSortDirection);
  const sp = { sortField, sortDirection, onSort };

  const rows = sortData(
    schedules.map((s) => ({
      ...s,
      statusRank: STATUS_ORDER[s.status],
      campaigns: s.campaignNames.length,
      dateRange: s.startDate,
      recurrence: recurrenceLabel(s),
      hoursOfDay: s.hours[0] ?? 0,
      bidAdjustment: s.actionType === "pause" ? -1000 : s.budgetModifier ?? 0,
    })),
    sortField,
    sortDirection,
  );
  const shown = rows.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div data-table-frame className="rounded-lg border border-border bg-card">
      <Table variant="primary">
        <TableHeader>
          <TableRow className="bg-card hover:bg-card">
            {editing && (
              <TableHead className="w-10">
                <Checkbox
                  checked={shown.length > 0 && shown.every((s) => ticked?.has(s.id)) ? true : shown.some((s) => ticked?.has(s.id)) ? "indeterminate" : false}
                  onCheckedChange={(v) => onTick?.(shown.map((s) => s.id), !!v)}
                  aria-label="Tick every schedule on this page"
                />
              </TableHead>
            )}
            <SortableTableHead field="statusRank" {...sp} className="w-[110px]">Job Status</SortableTableHead>
            <SortableTableHead field="name" {...sp} className="min-w-[200px]">Automation Name</SortableTableHead>
            <SortableTableHead field="campaigns" {...sp} className="min-w-[220px]">Selected Campaigns</SortableTableHead>
            <SortableTableHead field="createdAt" {...sp}>Date Created</SortableTableHead>
            <SortableTableHead field="dateRange" {...sp}>Date Range</SortableTableHead>
            <SortableTableHead field="recurrence" {...sp}>Recurrence</SortableTableHead>
            <SortableTableHead field="hoursOfDay" {...sp}>Hours of Day</SortableTableHead>
            <SortableTableHead field="bidAdjustment" {...sp} align="right" className="text-right">Bid Adjustment</SortableTableHead>
          </TableRow>
        </TableHeader>
        <TableBody empty={empty ?? <TableEmpty colSpan={editing ? 9 : 8} title="No schedules yet" tip="Create a schedule and its jobs show up here." />}>
          {shown.map((s) => (
            <TableRow key={s.id} data-state={ticked?.has(s.id) ? "selected" : undefined} className="group data-[state=selected]:bg-selected">
              {editing && (
                <TableCell><Checkbox checked={!!ticked?.has(s.id)} onCheckedChange={(v) => onTick?.([s.id], !!v)} aria-label={`Tick ${s.name}`} /></TableCell>
              )}
              <TableCell><ToneMark status={s.status} label={statusLabel(s.status)} /></TableCell>
              <TableCell>
                <button type="button" className="max-w-[260px] truncate text-left text-sm font-medium text-primary-text hover:underline" title="See every job this schedule ran" onClick={() => navigate(`/dayparting/scheduled/${s.id}`)}>
                  {s.name}
                </button>
              </TableCell>
              <TableCell><CampaignList names={s.campaignNames} className="max-w-[210px]" /></TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{format(new Date(s.createdAt), "MMM dd, yyyy")}</TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground"><Stacked title={dateRangeLabel(s)} parts={dateRangeLabel(s).split(" – ").map((x, i) => (i ? `to ${x}` : x))} /></TableCell>
              <TableCell className="whitespace-nowrap text-body">{recurrenceLabel(s)}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums text-body"><Stacked title={hoursLabel(s.hours)} parts={hoursLabel(s.hours).split(" · ")} /></TableCell>
              <TableCell className="text-right"><BidAdjustment schedule={s} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TablePagination page={page} pageSize={pageSize} totalItems={schedules.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
