import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FloatingPanel } from "@/components/kit/FloatingPanel";
import { SearchField } from "@/components/bars";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TablePagination } from "@/components/tables/TablePagination";
import { DATE_FORMAT_17 } from "@legacy/constants/datetime.constants";
import { LOG_ENTITY_TYPES } from "@legacy/constants/logs.constants";
import type { ICreatedTable, ILogsData } from "@legacy/interfaces/logs/logs.interface";
import { convertUtcToTimezoneDate } from "@legacy/utils/datetime.utils";

const EXECUTE_ROUTE = { RULE: "/advertising/rules/applied", DAYPARTING_JOB: "/dayparting" } as const;
const LINK = "text-2xs font-medium text-primary-text hover:underline";

const when = (log: ILogsData) => (log.timestamp ? convertUtcToTimezoneDate(log.timestamp, DATE_FORMAT_17) : null);

/**
 * A log's "View …" link, or nothing when it has nothing more to show. Bulk edits and created items open an
 * in-screen popup (info, not an edit: the page stays usable) holding the app's one table; an execution goes to its
 * rule or dayparting job.
 */
export function LogViewLink({ data }: { data: ILogsData }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const entity = (LOG_ENTITY_TYPES[data.entityType ?? ""] ?? "item").toLowerCase();

  if (data.logType === "BULK_EDIT" && data.bulkChanges?.length) {
    return (
      <>
        <button type="button" className={LINK} title={`View ${data.bulkChanges.length.toLocaleString()} changes`} onClick={() => setOpen(true)}>
          View bulk edit
        </button>
        {open && <BulkPopup log={data} onClose={() => setOpen(false)} />}
      </>
    );
  }
  if (data.logType === "EXECUTE" && data.executeTarget) {
    return (
      <button type="button" className={LINK} title={data.executeTarget.name} onClick={() => navigate(EXECUTE_ROUTE[data.executeTarget!.kind])}>
        View execution
      </button>
    );
  }
  if (data.logType === "CREATE" && data.createdTable) {
    return (
      <>
        <button type="button" className={LINK} onClick={() => setOpen(true)}>
          View created {entity}
        </button>
        {open && (
          <TablePopup
            anchorKey={`${data.entityId}-created`}
            title={`Created ${entity}`}
            subtitle={[data.userName || data.userId, when(data)].filter(Boolean).join(" · ")}
            table={data.createdTable}
            onClose={() => setOpen(false)}
          />
        )}
      </>
    );
  }
  return null;
}

/** Every row of one bulk edit, each with its own from and to: searchable, paged. */
function BulkPopup({ log, onClose }: { log: ILogsData; onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const changes = log.bulkChanges ?? [];
  const entity = LOG_ENTITY_TYPES[log.entityType ?? ""] ?? "Entity";
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? changes.filter((c) => [c.name, c.id, c.fieldName, c.from, c.to].some((v) => (v ?? "").toLowerCase().includes(term))) : changes;
  }, [changes, search]);

  return (
    <FloatingPanel
      name="logBulkEdit"
      label="Bulk edit"
      anchorKey={log.entityId ?? log.timestamp}
      onClose={onClose}
      width={640}
      maxHeight={620}
      title={`Bulk edit · ${changes.length.toLocaleString()} changes`}
      subtitle={[log.fieldName, log.userName, when(log)].filter(Boolean).join(" · ")}
    >
      <div className="space-y-3 p-4">
        <SearchField placeholder={`Search ${entity.toLowerCase()}`} value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table variant="secondary">
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <TableHead className="w-10 text-right">#</TableHead>
                <TableHead>{entity}</TableHead>
                <TableHead>Field</TableHead>
                <TableHead className="text-right">From</TableHead>
                <TableHead className="text-right">To</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody empty={<TableEmpty colSpan={5} kind="no-results" query={search} action={{ label: "Clear search", onClick: () => setSearch("") }} />}>
              {shown.slice((page - 1) * pageSize, page * pageSize).map((c, i) => (
                <TableRow key={c.id}>
                  <TableCell className="text-right text-muted-foreground">{(page - 1) * pageSize + i + 1}</TableCell>
                  <TableCell>
                    <span className="block max-w-[260px] truncate font-medium text-foreground" title={c.name}>{c.name}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{c.fieldName ?? log.fieldName ?? "-"}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{c.from || "-"}</TableCell>
                  <TableCell className="text-right font-medium text-foreground">{c.to || "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination page={page} pageSize={pageSize} totalItems={shown.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </div>
      </div>
    </FloatingPanel>
  );
}

/** A created item's data: one table. */
function TablePopup({ title, subtitle, table, onClose, anchorKey }: { title: string; subtitle?: string; table: ICreatedTable; onClose: () => void; anchorKey?: string }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  return (
    <FloatingPanel name="logCreated" label={title} anchorKey={anchorKey} onClose={onClose} width={720} maxHeight={560} title={title} subtitle={subtitle}>
      <div className="p-4">
        <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table variant="secondary">
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                {table.columns.map((c) => <TableHead key={c}>{c}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.rows.slice((page - 1) * pageSize, page * pageSize).map((row, i) => (
                <TableRow key={i}>
                  {row.map((cell, j) => (
                    <TableCell key={table.columns[j]} className={j === 0 ? "font-medium text-foreground" : "text-muted-foreground"}>
                      <span className="block max-w-[240px] truncate" title={cell || undefined}>{cell || "-"}</span>
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination page={page} pageSize={pageSize} totalItems={table.rows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </div>
      </div>
    </FloatingPanel>
  );
}
