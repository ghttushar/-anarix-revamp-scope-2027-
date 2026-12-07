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
import { mockAudiences } from "@/data/mockAMC";
import { toast } from "@/lib/toast";
import { AppTaskbar } from "@/components/layout/AppTaskbar";

const statusColors: Record<string, string> = {
  ready: "bg-success/10 text-success",
  building: "bg-primary/10 text-primary",
  expired: "bg-muted text-muted-foreground",
};


const breadcrumbItems = [
  { label: "AMC", href: "/amc/audiences" },
  { label: "Audiences" },
];
export default function AMCAudiences() {
  const [searchQuery, setSearchQuery] = useState("");

  const t = useTableSortPin(["name", "size", "source", "createdAt", "status"]);
  const picks = useSearchPicks(mockAudiences, (a) => ({ id: a.id, name: a.name, meta: [{ label: "Source", value: a.source }, { value: a.status }] }), "audiences");
  const matches = picks.apply(mockAudiences);
  const filtered = t.sort(matches);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="AMC Audiences" subtitle="The shoppers your AMC queries found" />
        <AppTaskbar />

        <div className="space-y-2">
          <DataTableToolbar
            picker={picks.picker}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search audiences..."
            onDownload={() => exportVisibleTable(null, "audiences.csv", "audiences")}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="name" {...t.sp} {...t.pin("name", undefined, true)}>Audience Name</SortableTableHead>
                <SortableTableHead field="size" {...t.sp} {...t.pin("size", undefined, true)}>Size</SortableTableHead>
                <SortableTableHead field="source" {...t.sp} {...t.pin("source", undefined, true)}>Source Query</SortableTableHead>
                <SortableTableHead field="createdAt" {...t.sp} {...t.pin("createdAt", undefined, true)}>Created</SortableTableHead>
                <SortableTableHead field="status" {...t.sp} {...t.pin("status", undefined, true)}>Status</SortableTableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(a => (
                <TableRow key={a.id} className="group">
                  <TableCell {...t.pin("name", "font-medium")}>{a.name}</TableCell>
                  <TableCell {...t.pin("size")}>{a.size.toLocaleString()}</TableCell>
                  <TableCell {...t.pin("source", "text-muted-foreground")}>{a.source}</TableCell>
                  <TableCell {...t.pin("createdAt", "text-muted-foreground")}>{a.createdAt}</TableCell>
                  <TableCell {...t.pin("status")}><Badge className={statusColors[a.status]}>{a.status}</Badge></TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                (searchQuery ? (
                  <TableEmpty colSpan={5} kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
                ) : (
                  <TableEmpty colSpan={5} title="No audiences yet" tip="Audiences from your AMC instance appear here after the next sync." />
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
