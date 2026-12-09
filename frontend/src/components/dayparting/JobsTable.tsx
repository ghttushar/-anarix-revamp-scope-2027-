import { useState } from "react";
import { format } from "date-fns";
import { Pause, Play, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/motion/HoldButton";
import { NameCell } from "@/components/status/StatusBadge";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead, sortData, getSortHandler } from "@/components/tables/SortableTableHead";
import type { DayPartingSchedule } from "@/types/dayparting";

/*
  Day Parting › History: one table, every dayparting job. Columns: Job ID, Title (its status under it, like every
  name cell), Job Type, Campaigns, Created At, Updated At, Triggered At. Row actions (pause / resume, delete) only in edit mode, as the first column.
*/

const JOB_TYPE: Record<DayPartingSchedule["actionType"], string> = {
  pause: "Pause",
  reduce_budget: "Reduce budget",
  increase_budget: "Increase budget",
};
const REPEAT: Record<DayPartingSchedule["repeatType"], string> = { daily: "Daily", weekly: "Weekly", custom: "Custom", once: "Once" };

export const jobTypeOf = (j: DayPartingSchedule) =>
  `${JOB_TYPE[j.actionType] ?? j.actionType}${j.budgetModifier ? ` ${j.budgetModifier > 0 ? "+" : ""}${j.budgetModifier}%` : ""}`;

const when = (iso?: string) => (iso ? format(new Date(iso), "MMM dd, yyyy HH:mm") : "—");

interface JobsTableProps {
  jobs: DayPartingSchedule[];
  editing?: boolean;
  onPauseResume?: (id: string) => void;
  onDelete?: (id: string) => void;
  empty?: React.ReactNode;
}

export function JobsTable({ jobs, editing = false, onPauseResume, onDelete, empty }: JobsTableProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const onSort = getSortHandler(sortField, setSortField, sortDirection, setSortDirection);
  const sp = { sortField, sortDirection, onSort };

  const rows = sortData(
    jobs.map((j) => ({ ...j, jobType: jobTypeOf(j), campaigns: j.campaignNames.length, triggeredAt: j.lastRun ?? "" })),
    sortField,
    sortDirection,
  );
  const shown = rows.slice((page - 1) * pageSize, page * pageSize);
  const cols = 7 + (editing ? 1 : 0);

  return (
    <div data-table-frame className="rounded-lg border border-border bg-card">
      <Table variant="primary">
        <TableHeader>
          <TableRow>
            {editing && <TableHead className="w-[88px] text-center">Actions</TableHead>}
            <SortableTableHead field="id" {...sp} className="w-[110px]">Job ID</SortableTableHead>
            <SortableTableHead field="name" {...sp} className="min-w-[220px]">Title</SortableTableHead>
            <SortableTableHead field="jobType" {...sp}>Job Type</SortableTableHead>
            <SortableTableHead field="campaigns" {...sp} className="min-w-[220px]">Campaigns</SortableTableHead>
            <SortableTableHead field="createdAt" {...sp}>Created At</SortableTableHead>
            <SortableTableHead field="updatedAt" {...sp}>Updated At</SortableTableHead>
            <SortableTableHead field="triggeredAt" {...sp}>Triggered At</SortableTableHead>
          </TableRow>
        </TableHeader>
        <TableBody empty={empty ?? <TableEmpty colSpan={cols} title="No dayparting jobs yet" tip="Create a schedule and every job it runs shows up here." />}>
          {shown.map((j) => (
            <TableRow key={j.id}>
              {editing && (
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-0.5">
                    {j.status !== "draft" && j.status !== "completed" && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onPauseResume?.(j.id)} aria-label={j.status === "active" ? "Pause job" : "Resume job"} title={j.status === "active" ? "Pause" : "Resume"}>
                        {j.status === "active" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </Button>
                    )}
                    <HoldButton variant="icon" className="ml-1" onConfirm={() => onDelete?.(j.id)} aria-label="Hold to delete this job">
                      <Trash2 className="h-3.5 w-3.5" />
                    </HoldButton>
                  </div>
                </TableCell>
              )}
              <TableCell className="font-mono text-2xs text-muted-foreground">{j.id}</TableCell>
              <TableCell>
                <NameCell name={j.name} status={j.status} className="max-w-[280px]" />
              </TableCell>
              <TableCell>
                <span className="text-foreground">{j.jobType}</span>
                <span className="ml-1.5 text-2xs text-muted-foreground">{REPEAT[j.repeatType]}</span>
              </TableCell>
              <TableCell>
                <span className="flex max-w-[280px] items-center gap-1.5" title={j.campaignNames.join("\n")}>
                  <span className="truncate text-foreground">{j.campaignNames[0] ?? "—"}</span>
                  {j.campaignNames.length > 1 && (
                    <span className="shrink-0 rounded bg-hover px-1.5 py-px text-2xs font-medium tabular-nums text-primary">+{j.campaignNames.length - 1}</span>
                  )}
                </span>
              </TableCell>
              <TableCell className="text-muted-foreground">{when(j.createdAt)}</TableCell>
              <TableCell className="text-muted-foreground">{when(j.updatedAt)}</TableCell>
              <TableCell className="text-muted-foreground">{when(j.lastRun)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TablePagination page={page} pageSize={pageSize} totalItems={jobs.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
