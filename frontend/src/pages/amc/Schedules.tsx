import { useState } from "react";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { useSearchPicks } from "@/lib/useSearchPicks";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { mockSchedules } from "@/data/mockAMC";
import { Plus } from "lucide-react";
import { toast } from "@/lib/toast";
import { AppTaskbar } from "@/components/layout/AppTaskbar";

const statusColors: Record<string, string> = {
  active: "bg-success/10 text-success",
  paused: "bg-muted text-muted-foreground",
};


const breadcrumbItems = [
  { label: "AMC", href: "/amc/schedules" },
  { label: "Schedules" },
];
export default function AMCSchedules() {
  const [searchQuery, setSearchQuery] = useState("");

  const t = useTableSortPin(["name", "queryName", "frequency", "nextRun", "status"]);
  const picks = useSearchPicks(mockSchedules, (s) => ({ id: s.id, name: s.name, meta: [{ label: "Query", value: s.queryName }, { value: s.frequency }] }), "schedules");
  const matches = picks.apply(mockSchedules);
  const filtered = t.sort(matches);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="AMC Schedules"
          subtitle="Queries that run themselves, on your timetable"
        />
        <AppTaskbar />

        <div className="space-y-2">
          <DataTableToolbar
            picker={picks.picker}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search schedules..."
            primaryAction={{ label: "New schedule", write: true, onClick: () => toast.info("New schedule") }}
            onDownload={() => exportVisibleTable(null, "schedules.csv", "schedules")}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="name" {...t.sp} {...t.pin("name", undefined, true)}>Schedule Name</SortableTableHead>
                <SortableTableHead field="queryName" {...t.sp} {...t.pin("queryName", undefined, true)}>Query</SortableTableHead>
                <SortableTableHead field="frequency" {...t.sp} {...t.pin("frequency", undefined, true)}>Frequency</SortableTableHead>
                <SortableTableHead field="nextRun" {...t.sp} {...t.pin("nextRun", undefined, true)}>Next Run</SortableTableHead>
                <SortableTableHead field="status" {...t.sp} {...t.pin("status", undefined, true)}>Status</SortableTableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(s => (
                <TableRow key={s.id} className="group">
                  <TableCell {...t.pin("name", "font-medium")}>{s.name}</TableCell>
                  <TableCell {...t.pin("queryName", "text-muted-foreground")}>{s.queryName}</TableCell>
                  <TableCell {...t.pin("frequency", "capitalize")}>{s.frequency}</TableCell>
                  <TableCell {...t.pin("nextRun", "text-muted-foreground")}>{s.nextRun}</TableCell>
                  <TableCell {...t.pin("status")}><Badge className={statusColors[s.status]}>{s.status}</Badge></TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                (searchQuery ? (
                  <TableEmpty colSpan={5} kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
                ) : (
                  <TableEmpty colSpan={5} title="Nothing scheduled yet" tip="Schedule a saved query to have it run automatically." />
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
