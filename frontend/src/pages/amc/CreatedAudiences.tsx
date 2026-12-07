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
import { mockCreatedAudiences } from "@/data/mockAMC";
import { toast } from "@/lib/toast";
import { AppTaskbar } from "@/components/layout/AppTaskbar";

const statusColors: Record<string, string> = {
  active: "bg-success/10 text-success",
  paused: "bg-muted text-muted-foreground",
};

const typeColors: Record<string, string> = {
  lookalike: "bg-primary/10 text-primary",
  retargeting: "bg-warning/10 text-warning",
  custom: "bg-accent/20 text-accent-foreground",
};


const breadcrumbItems = [
  { label: "AMC", href: "/amc/created-audiences" },
  { label: "Created Audiences" },
];
export default function AMCCreatedAudiences() {
  const [searchQuery, setSearchQuery] = useState("");

  const t = useTableSortPin(["name", "type", "size", "lastUpdated", "status"]);
  const picks = useSearchPicks(mockCreatedAudiences, (ca) => ({ id: ca.id, name: ca.name, meta: [{ label: "Type", value: ca.type }, { value: ca.status }] }), "audiences");
  const matches = picks.apply(mockCreatedAudiences);
  const filtered = t.sort(matches);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Created Audiences" subtitle="Audiences ready to reach in your DSP campaigns" />
        <AppTaskbar />

        <div className="space-y-2">
          <DataTableToolbar
            picker={picks.picker}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search audiences..."
            onDownload={() => exportVisibleTable(null, "created-audiences.csv", "audiences")}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="name" {...t.sp} {...t.pin("name", undefined, true)}>Audience Name</SortableTableHead>
                <SortableTableHead field="type" {...t.sp} {...t.pin("type", undefined, true)}>Type</SortableTableHead>
                <SortableTableHead field="size" {...t.sp} {...t.pin("size", undefined, true)}>Size</SortableTableHead>
                <SortableTableHead field="lastUpdated" {...t.sp} {...t.pin("lastUpdated", undefined, true)}>Last Updated</SortableTableHead>
                <SortableTableHead field="status" {...t.sp} {...t.pin("status", undefined, true)}>Status</SortableTableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(ca => (
                <TableRow key={ca.id} className="group">
                  <TableCell {...t.pin("name", "font-medium")}>{ca.name}</TableCell>
                  <TableCell {...t.pin("type")}><Badge className={typeColors[ca.type]}>{ca.type}</Badge></TableCell>
                  <TableCell {...t.pin("size")}>{ca.size.toLocaleString()}</TableCell>
                  <TableCell {...t.pin("lastUpdated", "text-muted-foreground")}>{ca.lastUpdated}</TableCell>
                  <TableCell {...t.pin("status")}><Badge className={statusColors[ca.status]}>{ca.status}</Badge></TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                (searchQuery ? (
                  <TableEmpty colSpan={5} kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
                ) : (
                  <TableEmpty colSpan={5} title="No audiences created yet" tip="Run a query and save its results as an audience — it lands here." />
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
