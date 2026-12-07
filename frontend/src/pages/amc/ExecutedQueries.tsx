import { useState } from "react";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { useSearchPicks } from "@/lib/useSearchPicks";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { mockExecutedQueries } from "@/data/mockAMC";
import { Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { AppTaskbar } from "@/components/layout/AppTaskbar";

const statusColors: Record<string, string> = {
  completed: "bg-success/10 text-success",
  failed: "bg-destructive/10 text-destructive",
  running: "bg-primary/10 text-primary",
};


const breadcrumbItems = [
  { label: "AMC", href: "/amc/executed" },
  { label: "Executed Queries" },
];
export default function AMCExecutedQueries() {
  const [searchQuery, setSearchQuery] = useState("");

  const t = useTableSortPin(["queryName", "status", "executionTime", "resultsCount", "executedAt"]);
  const picks = useSearchPicks(mockExecutedQueries, (eq) => ({ id: eq.id, name: eq.queryName, meta: [{ label: "Run", value: eq.executedAt }, { value: eq.status }] }), "runs");
  const matches = picks.apply(mockExecutedQueries);
  const filtered = t.sort(matches, (r, f) => {
    if (f !== "executionTime") return (r as unknown as Record<string, unknown>)[f];
    const m = /(?:(\d+)m)?\s*(?:(\d+)s)?/.exec(r.executionTime);
    return m && (m[1] || m[2]) ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : null;
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Executed Queries" subtitle="Every query you've run, and what came back" />
        <AppTaskbar />

        <div className="space-y-2">
          <DataTableToolbar
            picker={picks.picker}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search executed queries..."
            onDownload={() => exportVisibleTable(null, "executed-queries.csv", "queries")}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="queryName" {...t.sp} {...t.pin("queryName", undefined, true)}>Query Name</SortableTableHead>
                <SortableTableHead field="status" {...t.sp} {...t.pin("status", undefined, true)}>Status</SortableTableHead>
                <SortableTableHead field="executionTime" {...t.sp} {...t.pin("executionTime", undefined, true)}>Execution Time</SortableTableHead>
                <SortableTableHead field="resultsCount" {...t.sp} {...t.pin("resultsCount", undefined, true)}>Results</SortableTableHead>
                <SortableTableHead field="executedAt" {...t.sp} {...t.pin("executedAt", undefined, true)}>Executed At</SortableTableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(eq => (
                <TableRow key={eq.id} className="group">
                  <TableCell {...t.pin("queryName", "font-medium")}>{eq.queryName}</TableCell>
                  <TableCell {...t.pin("status")}>
                    <Badge className={statusColors[eq.status]}>
                      {eq.status === "running" && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                      {eq.status}
                    </Badge>
                  </TableCell>
                  <TableCell {...t.pin("executionTime", "text-muted-foreground")}>{eq.executionTime}</TableCell>
                  <TableCell {...t.pin("resultsCount")}>{eq.resultsCount > 0 ? eq.resultsCount.toLocaleString() : "—"}</TableCell>
                  <TableCell {...t.pin("executedAt", "text-muted-foreground")}>{eq.executedAt}</TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                (searchQuery ? (
                  <TableEmpty colSpan={5} kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
                ) : (
                  <TableEmpty colSpan={5} title="No queries run yet" tip="Run a saved query from Queries and its results show up here." />
                ))
              )}
            </TableBody>
          </Table>
        </div>
        </div>
      </div>
</AppLayout>
  );
}
