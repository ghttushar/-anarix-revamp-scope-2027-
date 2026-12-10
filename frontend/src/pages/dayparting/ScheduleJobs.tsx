import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { endOfDay, format, startOfDay, subDays } from "date-fns";
import { ChevronRight, Pencil } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { TablePagination } from "@/components/tables/TablePagination";
import { GroupHeaderRow, groupSort, withGroupHeaders } from "@/components/tables/groupRows";
import { Button } from "@/components/ui/button";
import { ToneMark } from "@/components/status/StatusBadge";
import { HistoryEmpty, downloadCsv } from "@/components/rules/RunMarks";
import { BidAdjustment, CampaignList, recurrenceLabel, statusLabel } from "@/components/dayparting/ScheduledJobsTable";
import { JobDetailDialog } from "@/components/dayparting/JobDetailDialog";
import { schedules } from "@/data/mockDayParting";
import { hoursLabel, jobsForSchedule, type DaypartingJob, type JobStatus } from "@/data/mockDaypartingJobs";
import type { DayPartingSchedule } from "@/types/dayparting";

type SortField = "id" | "title" | "jobType" | "campaigns" | "status" | "createdAt" | "updatedAt" | "triggeredAt";
type GroupBy = "none" | "status" | "jobType";
const STATUS_ORDER: Record<JobStatus, number> = { failed: 0, partial: 1, success: 2 };
const JOB_STATUS_LABEL: Record<JobStatus, string> = { success: "Success", partial: "Partial", failed: "Failed" };
const when = (d: Date) => format(d, "MMM dd, yyyy HH:mm");

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses", short: "All" },
  { value: "success", label: "Success" },
  { value: "partial", label: "Partial" },
  { value: "failed", label: "Failed" },
];
const GROUP_OPTIONS = [
  { value: "none", label: "No grouping", short: "None" },
  { value: "status", label: "Status" },
  { value: "jobType", label: "Job type" },
];

/**
 * Day Parting › Scheduled Jobs › a schedule: layer 2, like Applied Rules › a rule. Every job this schedule ran (date /
 * status filters and Group by in the page bar); View details opens what a job changed (JobDetailDialog, layer 3).
 */
export default function ScheduleJobs() {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const navigate = useNavigate();
  const schedule = schedules.find((s) => s.id === scheduleId);
  if (!schedule) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <PageHeader title="Day Parting" />
          <AppTaskbar breadcrumbs={[{ label: "Scheduled Jobs", href: "/dayparting/scheduled" }, { label: "Schedule not found" }]} />
          <div className="rounded-lg border border-border bg-card">
            <HistoryEmpty
              title="This schedule isn't here"
              hint="It may have been deleted, or the link is out of date."
              action={<Button size="xs" variant="outline" onClick={() => navigate("/dayparting/scheduled")}>Back to Scheduled Jobs</Button>}
            />
          </div>
        </div>
      </AppLayout>
    );
  }
  return <Jobs schedule={schedule} />;
}

function Jobs({ schedule }: { schedule: DayPartingSchedule }) {
  const navigate = useNavigate();
  const allJobs = jobsForSchedule(schedule);
  // The range ends at the newest job, so a schedule that ended long ago still opens on its jobs.
  const [range, setRange] = useState(() => {
    const to = allJobs[0]?.triggeredAt ?? new Date();
    return { from: subDays(to, 30), to };
  });
  const [status, setStatus] = useState("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("none");
  const [sortField, setSortField] = useState<SortField | null>("triggeredAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [openJob, setOpenJob] = useState<DaypartingJob | null>(null);

  const inRange = (j: DaypartingJob) => j.triggeredAt.getTime() >= startOfDay(range.from).getTime() && j.triggeredAt.getTime() <= endOfDay(range.to).getTime();

  const jobs = useMemo(() => {
    const list = allJobs.filter((j) => inRange(j) && (status === "all" || j.status === status));
    if (!sortField) return list;
    const dir = sortDirection === "asc" ? 1 : -1;
    const val = (j: DaypartingJob): number | string =>
      sortField === "status" ? STATUS_ORDER[j.status] : sortField === "campaigns" ? j.campaigns.length : j[sortField] instanceof Date ? (j[sortField] as Date).getTime() : (j[sortField] as string);
    return [...list].sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allJobs, range, status, sortField, sortDirection]);

  // Group by (page bar): each group's jobs sit together under a thin header row.
  const keyOf = groupBy === "status" ? (j: DaypartingJob) => j.status : groupBy === "jobType" ? (j: DaypartingJob) => j.jobType : null;
  const grouped = groupSort(jobs, keyOf, groupBy === "status" ? ["failed", "partial", "success"] : []);
  const pageJobs = grouped.rows.slice((page - 1) * pageSize, page * pageSize);

  const counts = useMemo(() => {
    const c = { success: 0, partial: 0, failed: 0 };
    allJobs.forEach((j) => inRange(j) && c[j.status]++);
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allJobs, range]);

  const onSort = (field: string) => {
    const f = field as SortField;
    if (sortField !== f) {
      setSortField(f);
      setSortDirection("desc");
    } else if (sortDirection === "desc") setSortDirection("asc");
    else {
      setSortField("triggeredAt");
      setSortDirection("desc");
    }
    setPage(1);
  };
  const sp = { sortField, sortDirection, onSort };

  const exportJobs = () =>
    downloadCsv(
      `${schedule.name.toLowerCase().replace(/\s+/g, "-")}-jobs.csv`,
      ["Job ID", "Title", "Job Type", "Campaigns", "Status", "Created At", "Updated At", "Triggered At"],
      grouped.rows.map((j) => [j.id, j.title, j.jobType, j.campaigns.join(" | "), j.status, format(j.createdAt, "yyyy-MM-dd HH:mm:ss"), format(j.updatedAt, "yyyy-MM-dd HH:mm:ss"), format(j.triggeredAt, "yyyy-MM-dd HH:mm")])
    );

  const row = (j: DaypartingJob) => (
    <TableRow key={j.id} className="group cursor-pointer" onClick={() => setOpenJob(j)}>
      <TableCell className="whitespace-nowrap font-mono text-2xs text-muted-foreground">{j.id}</TableCell>
      <TableCell className="max-w-[280px] truncate font-medium text-foreground">{j.title}</TableCell>
      <TableCell className="whitespace-nowrap text-body">{j.jobType}</TableCell>
      <TableCell><CampaignList names={j.campaigns} /></TableCell>
      <TableCell><ToneMark status={j.status} label={JOB_STATUS_LABEL[j.status]} /></TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{when(j.createdAt)}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{when(j.updatedAt)}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{when(j.triggeredAt)}</TableCell>
      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
        <Button variant="outline" size="xs" className="gap-1" onClick={() => setOpenJob(j)} aria-label={`View details of ${j.id}`}>
          View details
          <ChevronRight className="h-3 w-3" />
        </Button>
      </TableCell>
    </TableRow>
  );

  return (
    <AppLayout>
      <div className="flex min-h-0 min-w-0 flex-1">
        <div className="min-w-0 flex-1 space-y-4">
          <PageHeader title="Day Parting" />

          <AppTaskbar
            breadcrumbs={[{ label: "Scheduled Jobs", href: "/dayparting/scheduled" }, { label: schedule.name }]}
            showDateRange
            dateRangeOverride={range}
            onDateRangeOverrideChange={(r) => {
              setRange(r);
              setPage(1);
            }}
            filters={[
              { key: "status", label: "Status", value: status, options: STATUS_OPTIONS, onChange: (v: string) => { setStatus(v); setPage(1); } },
              { key: "group", label: "Group by", value: groupBy, options: GROUP_OPTIONS, onChange: (v: string) => { setGroupBy(v as GroupBy); setPage(1); } },
            ]}
          />

          {/* The schedule at a glance, and how its jobs went in this range. */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <ToneMark status={schedule.status} label={statusLabel(schedule.status)} />
              <span className="text-muted-foreground">{recurrenceLabel(schedule)}</span>
              <span className="tabular-nums text-muted-foreground">{hoursLabel(schedule.hours)}</span>
              <span className="text-muted-foreground">Bid adjustment <BidAdjustment schedule={schedule} /></span>
              <span className="text-muted-foreground"><span className="tabular-nums text-foreground">{schedule.campaignNames.length}</span> campaign{schedule.campaignNames.length === 1 ? "" : "s"}</span>
              <span className="text-muted-foreground">Last triggered <span className="text-foreground">{allJobs[0] ? when(allJobs[0].triggeredAt) : "never"}</span></span>
              {allJobs.length > 0 && (
                <span className="text-muted-foreground">
                  In this range: <span className="tabular-nums text-foreground">{counts.success}</span> successful
                  {counts.partial > 0 && <> · <span className="tabular-nums text-foreground">{counts.partial}</span> partial</>}
                  {counts.failed > 0 && <> · <span className="tabular-nums text-destructive">{counts.failed}</span> failed</>}
                </span>
              )}
            </div>
            <Button variant="outline" size="xs" className="gap-1.5" onClick={() => navigate(`/dayparting?schedule=${schedule.id}`)}>
              <Pencil className="h-3 w-3" />
              Edit schedule
            </Button>
          </div>

          <DataTableToolbar searchValue="" onSearchChange={() => {}} hideSearch onDownload={exportJobs} />
          <div data-table-frame className="rounded-lg border border-border bg-card">
            {jobs.length === 0 ? (
              allJobs.length === 0 ? (
                <HistoryEmpty
                  title="No jobs yet"
                  hint={schedule.status === "draft" ? "Drafts don't run. Turn the schedule on and its jobs show up here." : `${schedule.name} hasn't run yet. Its jobs show up here after the first window opens.`}
                />
              ) : (
                <HistoryEmpty
                  title="No jobs match these filters"
                  hint="Try another date range, or clear the status filter."
                  action={status !== "all" ? <Button size="xs" variant="outline" onClick={() => { setStatus("all"); setPage(1); }}>Clear filters</Button> : undefined}
                />
              )
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead field="id" {...sp} className="w-[130px]">Job ID</SortableTableHead>
                      <SortableTableHead field="title" {...sp} className="min-w-[220px]">Title</SortableTableHead>
                      <SortableTableHead field="jobType" {...sp}>Job Type</SortableTableHead>
                      <SortableTableHead field="campaigns" {...sp} className="min-w-[200px]">Campaigns</SortableTableHead>
                      <SortableTableHead field="status" {...sp}>Status</SortableTableHead>
                      <SortableTableHead field="createdAt" {...sp}>Created At</SortableTableHead>
                      <SortableTableHead field="updatedAt" {...sp}>Updated At</SortableTableHead>
                      <SortableTableHead field="triggeredAt" {...sp}>Triggered At</SortableTableHead>
                      <TableHead className="w-[120px] text-right">
                        <span className="sr-only">Details</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {withGroupHeaders(pageJobs, keyOf, row, (k) => (
                      <GroupHeaderRow key={`g-${k}`} label={groupBy === "status" ? JOB_STATUS_LABEL[k as JobStatus] : k} count={grouped.counts.get(k) ?? 0} colSpan={9} noun="job" />
                    ))}
                  </TableBody>
                </Table>
                <TablePagination
                  page={page}
                  pageSize={pageSize}
                  totalItems={jobs.length}
                  onPageChange={setPage}
                  onPageSizeChange={(s) => {
                    setPageSize(s);
                    setPage(1);
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>

      <JobDetailDialog job={openJob} schedule={schedule} onOpenChange={(o) => !o && setOpenJob(null)} />
    </AppLayout>
  );
}
