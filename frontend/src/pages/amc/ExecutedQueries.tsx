import { useState } from "react";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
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

  const filtered = mockExecutedQueries.filter((eq) =>
    eq.queryName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Executed Queries" subtitle="Every query you've run, and what came back" />
        <AppTaskbar />

        <div className="space-y-2">
          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search executed queries..."
            onDownload={() => exportVisibleTable(null, "executed-queries.csv", "queries")}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <TableHead>Query Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Execution Time</TableHead>
                <TableHead>Results</TableHead>
                <TableHead>Executed At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(eq => (
                <TableRow key={eq.id}>
                  <TableCell className="font-medium">{eq.queryName}</TableCell>
                  <TableCell>
                    <Badge className={statusColors[eq.status]}>
                      {eq.status === "running" && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                      {eq.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{eq.executionTime}</TableCell>
                  <TableCell>{eq.resultsCount > 0 ? eq.resultsCount.toLocaleString() : "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{eq.executedAt}</TableCell>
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
