import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Download } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { SearchField } from "@/components/bars";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { Button } from "@/components/ui/button";
import { StatusPill, HistoryEmpty, downloadCsv } from "@/components/rules/RunMarks";
import { entitiesForJob, type DaypartingJob, type JobEntity } from "@/data/mockDaypartingJobs";
import type { DayPartingSchedule } from "@/types/dayparting";
import { cn } from "@/lib/utils";

type Tab = "keywords" | "targets";
type SortField = "name" | "adGroupId" | "campaignId" | "liveBid" | "originalBid" | "updatedBid";
const money = (n: number) => `$${n.toFixed(2)}`;

/**
 * Day Parting › Scheduled Jobs › a job: layer 3. Every keyword and target the job changed, in two tabs, with their live,
 * original and updated bids. Same shell as the rule run popup (RunDetailDialog).
 */
export function JobDetailDialog({ job, schedule, onOpenChange }: { job: DaypartingJob | null; schedule: DayPartingSchedule; onOpenChange: (open: boolean) => void }) {
  const data = useMemo(() => (job ? entitiesForJob(job, schedule) : { keywords: [], targets: [] }), [job, schedule]);
  const [tab, setTab] = useState<Tab>("keywords");
  const [query, setQuery] = useState("");
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // A new job starts clean.
  useEffect(() => {
    setTab("keywords");
    setQuery("");
    setSortField(null);
    setPage(1);
  }, [job?.id]);

  const rows = tab === "keywords" ? data.keywords : data.targets;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((e) => !q || e.name.toLowerCase().includes(q) || e.adGroupId.includes(q) || e.campaignId.includes(q));
    if (!sortField) return list;
    if (sortField === "updatedBid") {
      const dir = sortDirection === "asc" ? 1 : -1;
      return [...list].sort((a, b) => ((a.updatedBid ?? -1) - (b.updatedBid ?? -1)) * dir);
    }
    return sortRows(list, sortField, sortDirection);
  }, [rows, query, sortField, sortDirection]);
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const failed = [...data.keywords, ...data.targets].filter((e) => e.failed).length;

  const onSort = (field: string) => {
    const f = field as SortField;
    if (sortField !== f) {
      setSortField(f);
      setSortDirection("asc");
    } else if (sortDirection === "asc") setSortDirection("desc");
    else setSortField(null);
    setPage(1);
  };
  const sp = { sortField, sortDirection, onSort };
  const first = tab === "keywords" ? "Keyword" : "Target ID";

  const exportCsv = () => {
    if (!job) return;
    downloadCsv(
      `${job.id}-${tab}.csv`,
      [first, "Ad Group ID", "Campaign ID", "Live Bid", "Original Bid", "Updated Bid"],
      filtered.map((e) => [e.name, e.adGroupId, e.campaignId, e.liveBid.toFixed(2), e.originalBid.toFixed(2), e.updatedBid === null ? (e.failed ? "failed" : "paused") : e.updatedBid.toFixed(2)])
    );
  };

  const updated = (e: JobEntity) => {
    if (e.updatedBid === null) return <span className={cn("text-2xs font-medium", e.failed ? "text-destructive" : "text-muted-foreground")}>{e.failed ? "Failed" : job?.kind === "apply" ? "Ad paused" : "Ad resumed"}</span>;
    const pct = e.originalBid ? ((e.updatedBid - e.originalBid) / e.originalBid) * 100 : 0;
    return (
      <span className="inline-flex items-baseline justify-end gap-1.5">
        <span className="font-medium text-foreground">{money(e.updatedBid)}</span>
        {Math.abs(pct) >= 0.5 && <span className={cn("text-2xs", pct > 0 ? "text-positive-600" : "text-danger-500")}>{pct > 0 ? "+" : "−"}{Math.abs(pct).toFixed(0)}%</span>}
      </span>
    );
  };

  return (
    <Dialog open={!!job} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[85vh] max-w-6xl flex-col gap-0 overflow-hidden p-0">
        {job && (
          <>
            {/* Header: which job, when; and what it touched, in small figures. */}
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4 pl-6 pr-14 pt-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <DialogTitle className="truncate text-base font-semibold">{job.title}</DialogTitle>
                  <StatusPill status={job.status} />
                </div>
                <DialogDescription className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-mono text-faint">{job.id}</span>
                  <span className="text-faint">·</span>
                  <span>{job.jobType}</span>
                  <span className="text-faint">·</span>
                  <span>Triggered {format(job.triggeredAt, "dd MMM yyyy, HH:mm")}</span>
                  <span className="text-faint">·</span>
                  <span>{job.campaigns.length} campaign{job.campaigns.length === 1 ? "" : "s"}</span>
                </DialogDescription>
              </div>
              <div className="flex shrink-0 items-start gap-5">
                {[
                  { label: "Keywords", value: data.keywords.length, cls: "text-foreground" },
                  { label: "Targets", value: data.targets.length, cls: "text-foreground" },
                  { label: "Failed", value: failed, cls: failed ? "text-destructive" : "text-muted-foreground" },
                ].map((s) => (
                  <div key={s.label} className="text-right">
                    <p className="text-2xs uppercase tracking-wide text-faint">{s.label}</p>
                    <p className={cn("text-lg font-semibold tabular-nums leading-tight", s.cls)}>{s.value.toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Tabs, then search and export. */}
            <div className="px-6 pt-2">
              <UnderlineTabs
                tabs={[
                  { value: "keywords", label: "Keywords", count: data.keywords.length },
                  { value: "targets", label: "Targets", count: data.targets.length },
                ]}
                value={tab}
                onChange={(v) => {
                  setTab(v as Tab);
                  setQuery("");
                  setSortField(null);
                  setPage(1);
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-6 py-2.5">
              <SearchField
                className="w-60"
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder={tab === "keywords" ? "Search keyword or ID…" : "Search target, ad group or campaign ID…"}
                ariaLabel={`Search ${tab}`}
              />
              <Button variant="outline" size="xs" className="ml-auto gap-1.5" onClick={exportCsv} disabled={filtered.length === 0}>
                <Download className="h-3.5 w-3.5" />
                Export
              </Button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto">
              {rows.length === 0 ? (
                <HistoryEmpty title={`No ${tab} in this job`} hint={`This job didn't change any ${tab}.`} />
              ) : filtered.length === 0 ? (
                <HistoryEmpty title={`No ${tab} match`} hint="Try another search." action={<Button size="xs" variant="outline" onClick={() => setQuery("")}>Clear search</Button>} />
              ) : (
                <Table variant="secondary">
                  <TableHeader className="sticky top-0 z-10">
                    <TableRow>
                      <SortableTableHead field="name" {...sp} className="min-w-[220px]">{first}</SortableTableHead>
                      <SortableTableHead field="adGroupId" {...sp}>Ad Group ID</SortableTableHead>
                      <SortableTableHead field="campaignId" {...sp}>Campaign ID</SortableTableHead>
                      <SortableTableHead field="liveBid" {...sp} align="right" className="text-right">Live Bid</SortableTableHead>
                      <SortableTableHead field="originalBid" {...sp} align="right" className="text-right">Original Bid</SortableTableHead>
                      <SortableTableHead field="updatedBid" {...sp} align="right" className="text-right">Updated Bid</SortableTableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((e, i) => (
                      <TableRow key={`${e.name}-${i}`}>
                        <TableCell className={cn(tab === "keywords" ? "font-medium text-foreground" : "font-mono text-xs text-foreground")}>{e.name}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground" title={e.campaign}>{e.adGroupId}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground" title={e.campaign}>{e.campaignId}</TableCell>
                        <TableCell className="text-right tabular-nums text-body">{money(e.liveBid)}</TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{money(e.originalBid)}</TableCell>
                        <TableCell className="text-right tabular-nums">{updated(e)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            {filtered.length > 0 && (
              <div className="border-t border-border">
                <TablePagination
                  page={page}
                  pageSize={pageSize}
                  totalItems={filtered.length}
                  onPageChange={setPage}
                  onPageSizeChange={(s) => {
                    setPageSize(s);
                    setPage(1);
                  }}
                />
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
