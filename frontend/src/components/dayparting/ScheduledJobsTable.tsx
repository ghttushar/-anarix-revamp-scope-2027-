import { useState, type ReactNode } from "react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Pause, Play, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/motion/HoldButton";
import { ToneMark } from "@/components/status/StatusBadge";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead, sortData, getSortHandler } from "@/components/tables/SortableTableHead";
import { bidAdjustmentLabel, hoursLabel } from "@/data/mockDaypartingJobs";
import { cn } from "@/lib/utils";
import type { DayPartingSchedule } from "@/types/dayparting";

/*
  Day Parting › Scheduled Jobs, layer 1: every schedule. Its name opens layer 2 (the jobs it ran). Columns: Job Status,
  Rule Name, Selected Campaigns, Date Created, Date Range, Recurrence, Hours of Day, Bid Adjustment, Action.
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

interface Props {
  schedules: DayPartingSchedule[];
  onPauseResume?: (id: string) => void;
  onDelete?: (id: string) => void;
  empty?: ReactNode;
}

export function ScheduledJobsTable({ schedules, onPauseResume, onDelete, empty }: Props) {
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
            <SortableTableHead field="statusRank" {...sp} className="w-[110px]">Job Status</SortableTableHead>
            <SortableTableHead field="name" {...sp} className="min-w-[200px]">Rule Name</SortableTableHead>
            <SortableTableHead field="campaigns" {...sp} className="min-w-[220px]">Selected Campaigns</SortableTableHead>
            <SortableTableHead field="createdAt" {...sp}>Date Created</SortableTableHead>
            <SortableTableHead field="dateRange" {...sp} className="min-w-[200px]">Date Range</SortableTableHead>
            <SortableTableHead field="recurrence" {...sp}>Recurrence</SortableTableHead>
            <SortableTableHead field="hoursOfDay" {...sp}>Hours of Day</SortableTableHead>
            <SortableTableHead field="bidAdjustment" {...sp} align="right" className="text-right">Bid Adjustment</SortableTableHead>
            <TableHead className="w-[88px] text-center">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody empty={empty ?? <TableEmpty colSpan={9} title="No schedules yet" tip="Create a schedule and its jobs show up here." />}>
          {shown.map((s) => (
            <TableRow key={s.id} className="group">
              <TableCell><ToneMark status={s.status} label={statusLabel(s.status)} /></TableCell>
              <TableCell>
                <button type="button" className="max-w-[260px] truncate text-left text-sm font-medium text-primary-text hover:underline" title="See every job this schedule ran" onClick={() => navigate(`/dayparting/scheduled/${s.id}`)}>
                  {s.name}
                </button>
              </TableCell>
              <TableCell><CampaignList names={s.campaignNames} /></TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{format(new Date(s.createdAt), "MMM dd, yyyy")}</TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{dateRangeLabel(s)}</TableCell>
              <TableCell className="whitespace-nowrap text-body">{recurrenceLabel(s)}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums text-body">{hoursLabel(s.hours)}</TableCell>
              <TableCell className="text-right"><BidAdjustment schedule={s} /></TableCell>
              <TableCell className="text-center">
                <div className="flex items-center justify-center gap-0.5">
                  {s.status !== "draft" && s.status !== "completed" && (
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onPauseResume?.(s.id)} aria-label={s.status === "active" ? `Pause ${s.name}` : `Resume ${s.name}`} title={s.status === "active" ? "Pause" : "Resume"}>
                      {s.status === "active" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </Button>
                  )}
                  <HoldButton variant="icon" className="ml-1" onConfirm={() => onDelete?.(s.id)} aria-label={`Hold to delete ${s.name}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </HoldButton>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TablePagination page={page} pageSize={pageSize} totalItems={schedules.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
