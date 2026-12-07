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
import { mockInstances } from "@/data/mockAMC";
import { toast } from "@/lib/toast";
import { AppTaskbar } from "@/components/layout/AppTaskbar";

const statusColors: Record<string, string> = {
  active: "bg-success/10 text-success",
  inactive: "bg-muted text-muted-foreground",
  provisioning: "bg-warning/10 text-warning",
};


const breadcrumbItems = [
  { label: "AMC", href: "/amc/instances" },
  { label: "Instances" },
];
export default function AMCInstances() {
  const [searchQuery, setSearchQuery] = useState("");

  const t = useTableSortPin(["instanceId", "advertiserName", "region", "createdAt", "status"]);
  const picks = useSearchPicks(mockInstances, (i) => ({ id: i.id, name: i.advertiserName, meta: [{ label: "ID", value: i.instanceId }, { value: i.region }] }), "instances");
  const matches = picks.apply(mockInstances);
  const filtered = t.sort(matches);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="AMC Instances" subtitle="Your Amazon Marketing Cloud workspaces, connected and ready" />
        <AppTaskbar />

        <div className="space-y-2">
          <DataTableToolbar
            picker={picks.picker}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search instances..."
            onDownload={() => exportVisibleTable(null, "instances.csv", "instances")}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="instanceId" {...t.sp} {...t.pin("instanceId", undefined, true)}>Instance ID</SortableTableHead>
                <SortableTableHead field="advertiserName" {...t.sp} {...t.pin("advertiserName", undefined, true)}>Advertiser</SortableTableHead>
                <SortableTableHead field="region" {...t.sp} {...t.pin("region", undefined, true)}>Region</SortableTableHead>
                <SortableTableHead field="createdAt" {...t.sp} {...t.pin("createdAt", undefined, true)}>Created</SortableTableHead>
                <SortableTableHead field="status" {...t.sp} {...t.pin("status", undefined, true)}>Status</SortableTableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(i => (
                <TableRow key={i.id} className="group">
                  <TableCell {...t.pin("instanceId", "font-mono text-sm")}>{i.instanceId}</TableCell>
                  <TableCell {...t.pin("advertiserName", "font-medium")}>{i.advertiserName}</TableCell>
                  <TableCell {...t.pin("region", "text-muted-foreground")}>{i.region}</TableCell>
                  <TableCell {...t.pin("createdAt", "text-muted-foreground")}>{i.createdAt}</TableCell>
                  <TableCell {...t.pin("status")}><Badge className={statusColors[i.status]}>{i.status}</Badge></TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                (searchQuery ? (
                  <TableEmpty colSpan={5} kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
                ) : (
                  <TableEmpty colSpan={5} title="No AMC instances connected" tip="Connect an instance under Settings › Accounts to start querying." />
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
