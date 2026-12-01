import { useState } from "react";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

  const filtered = mockSchedules.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.queryName.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
                <TableHead>Schedule Name</TableHead>
                <TableHead>Query</TableHead>
                <TableHead>Frequency</TableHead>
                <TableHead>Next Run</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-muted-foreground">{s.queryName}</TableCell>
                  <TableCell className="capitalize">{s.frequency}</TableCell>
                  <TableCell className="text-muted-foreground">{s.nextRun}</TableCell>
                  <TableCell><Badge className={statusColors[s.status]}>{s.status}</Badge></TableCell>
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
