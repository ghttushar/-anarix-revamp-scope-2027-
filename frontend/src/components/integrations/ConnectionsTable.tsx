import { useState } from "react";
import { EmptyState } from "@/components/kit/EmptyState";
import { NameCell } from "@/components/status/StatusBadge";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { TablePagination } from "@/components/tables/TablePagination";
import { useTableSortPin } from "@/components/tables/sortRows";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import type { CatalogIntegration } from "@/data/integrationsCatalog";
import type { ConnectionSummary } from "./IntegrationTile";

export type ConnectionTableRow = ConnectionSummary & { integration: CatalogIntegration };

const COLUMNS = [
  { field: "label", label: "Connection" },
  { field: "integration", label: "Integration" },
  { field: "meta", label: "Set up for" },
  { field: "connectedAt", label: "Connected on" },
];

const since = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

interface Props {
  /** Already searched and filtered. */
  rows: ConnectionTableRow[];
  /** Every connection there is, to tell "nothing connected" from "nothing matches". */
  total: number;
  query: string;
  onOpen: (integrationId: string) => void;
  onBrowse: () => void;
  onClear: () => void;
}

/** Integrations › Connected: one row per number, account or workspace. A row opens its integration's page to manage it. */
export function ConnectionsTable({ rows, total, query, onOpen, onBrowse, onClear }: Props) {
  const t = useTableSortPin(COLUMNS.map((c) => c.field));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  if (rows.length === 0) {
    return (
      <EmptyState
        kind={total === 0 ? "empty" : query ? "no-results" : "filtered"}
        query={query}
        title={total === 0 ? "Nothing connected yet" : undefined}
        tip={total === 0 ? "Your numbers, accounts and workspaces show up here once you connect them." : undefined}
        action={total === 0 ? { label: "Browse integrations", onClick: onBrowse } : { label: "Clear search and filters", onClick: onClear }}
        className="rounded-xl border border-dashed border-border bg-card"
      />
    );
  }

  const sorted = t.sort(rows, (r, f) => (f === "integration" ? r.integration.name : r[f as "label" | "meta" | "connectedAt"]));
  // Removing the last row of the last page must not leave an empty page behind.
  const current = Math.min(page, Math.ceil(rows.length / pageSize));

  return (
    <div data-table-frame className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {COLUMNS.map((c) => (
              <SortableTableHead key={c.field} field={c.field} {...t.sp} {...t.pin(c.field, undefined, true)}>{c.label}</SortableTableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice((current - 1) * pageSize, current * pageSize).map((r) => (
            <TableRow key={`${r.integration.id}:${r.id}`} className="group cursor-pointer" onClick={() => onOpen(r.integration.id)}>
              <TableCell {...t.pin("label", "font-medium")}>
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted/60">{r.mark}</span>
                  <NameCell
                    status={r.paused ? "paused" : "active"}
                    name={
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onOpen(r.integration.id); }}
                        className="rounded-sm text-left hover:underline hover:underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                        aria-label={`Manage ${r.label} in ${r.integration.name}`}
                      >
                        {r.label}
                      </button>
                    }
                  />
                </div>
              </TableCell>
              <TableCell {...t.pin("integration")}>{r.integration.name}</TableCell>
              <TableCell {...t.pin("meta", "text-muted-foreground")}>{r.meta}</TableCell>
              <TableCell {...t.pin("connectedAt", "text-muted-foreground")}>{since(r.connectedAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TablePagination page={current} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} />
    </div>
  );
}
