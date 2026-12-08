import { useState } from "react";
import { AmcPage } from "@/components/amc/AmcPage";
import { AmcStatus } from "@/components/amc/AmcStatus";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { amcInstances } from "@/data/mockAMC";
import { amcDateTime } from "@/lib/amc/format";

/** AMC › Instances: every AMC instance on your accounts. */
export default function AMCInstances() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["customerCanonicalName", "instanceId", "creationDatetime", "creationStatus"]);
  const sorted = t.sort(amcInstances);
  const paged = sorted.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AmcPage layout="fill">
      <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <SortableTableHead field="instanceName" {...t.sp} isFixed className="sticky left-0 z-10 min-w-[220px] bg-card">Instance name</SortableTableHead>
              <SortableTableHead field="customerCanonicalName" {...t.sp} {...t.pin("customerCanonicalName", "min-w-[180px]", true)}>Account name</SortableTableHead>
              <SortableTableHead field="instanceId" {...t.sp} {...t.pin("instanceId", undefined, true)}>Instance ID</SortableTableHead>
              <SortableTableHead field="creationDatetime" {...t.sp} {...t.pin("creationDatetime", "min-w-[160px]", true)}>Created</SortableTableHead>
              <SortableTableHead field="creationStatus" {...t.sp} {...t.pin("creationStatus", undefined, true)}>Status</SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((i) => (
              <TableRow key={i.instanceId} className="group hover:bg-hover">
                <TableCell className="sticky left-0 z-10 bg-card font-medium text-foreground transition-colors group-hover:bg-hover">{i.instanceName}</TableCell>
                <TableCell {...t.pin("customerCanonicalName", "text-foreground")}>{i.customerCanonicalName}</TableCell>
                <TableCell {...t.pin("instanceId", "font-mono text-xs text-muted-foreground")}>{i.instanceId}</TableCell>
                <TableCell {...t.pin("creationDatetime", "tabular-nums text-muted-foreground")}>{amcDateTime(i.creationDatetime)}</TableCell>
                <TableCell {...t.pin("creationStatus")}><AmcStatus status={i.creationStatus} /></TableCell>
              </TableRow>
            ))}
            {amcInstances.length === 0 && <TableEmpty colSpan={5} title="No AMC instances yet" tip="Request an instance and it shows up here once Amazon has set it up." />}
          </TableBody>
        </Table>
        <TablePagination page={page} pageSize={pageSize} totalItems={amcInstances.length} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} />
      </div>
    </AmcPage>
  );
}
