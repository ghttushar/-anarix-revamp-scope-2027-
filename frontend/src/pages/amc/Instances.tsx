import { useState } from "react";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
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

  const filtered = mockInstances.filter((i) =>
    i.advertiserName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    i.instanceId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="AMC Instances" subtitle="Your Amazon Marketing Cloud workspaces, connected and ready" />
        <AppTaskbar />

        <div className="space-y-2">
          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search instances..."
            onDownload={() => exportVisibleTable(null, "instances.csv", "instances")}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <TableHead>Instance ID</TableHead>
                <TableHead>Advertiser</TableHead>
                <TableHead>Region</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(i => (
                <TableRow key={i.id}>
                  <TableCell className="font-mono text-sm">{i.instanceId}</TableCell>
                  <TableCell className="font-medium">{i.advertiserName}</TableCell>
                  <TableCell className="text-muted-foreground">{i.region}</TableCell>
                  <TableCell className="text-muted-foreground">{i.createdAt}</TableCell>
                  <TableCell><Badge className={statusColors[i.status]}>{i.status}</Badge></TableCell>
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
