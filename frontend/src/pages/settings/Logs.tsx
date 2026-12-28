import { useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar, type BarFilter } from "@/components/layout/AppTaskbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { TableEmpty } from "@/components/kit/EmptyState";
import { LogsTable } from "@/components/tables/LogsTable";
import { usePersistentState } from "@/hooks/usePersistentState";
import { exportCsv } from "@/lib/exportCsv";
import { LOGS_MOCK_ROWS } from "@legacy/constants/logs-mock";
import { LOG_ENTITY_TYPES, LOG_SOURCE_LABELS } from "@legacy/constants/logs.constants";
import { logActionLabel } from "@legacy/constants/table-columns/logs-table-colmns.constant";
import type { ILogsData } from "@legacy/interfaces/logs/logs.interface";
import { getTitleCaseString } from "@legacy/utils";

/**
 * Settings › Logs: every change made to the account. Built like every other page: the page bar holds the date,
 * a multi-select entity search and quiet filter dropdowns; the table toolbar exports; the table is the app's one
 * table. There is no change-log backend here, so it shows anarix-ui's sample logs.
 */
const ALL = "all";
const nameOf = (r: ILogsData) => r.entityName || r.entityId || "";
const typeOf = (r: ILogsData) => (r.entityType ? LOG_ENTITY_TYPES[r.entityType] ?? getTitleCaseString(r.entityType) : "");
const serviceOf = (r: ILogsData) => (r.service ? getTitleCaseString(r.service) : "");
const throughOf = (r: ILogsData) => (r.editSource ? LOG_SOURCE_LABELS[r.editSource] ?? getTitleCaseString(r.editSource) : "");

const optionsOf = (rows: ILogsData[], get: (r: ILogsData) => string, all: string) => [
  { value: ALL, label: all, short: "All" },
  ...[...new Set(rows.map(get).filter(Boolean))].sort().map((v) => ({ value: v, label: v })),
];

export default function Logs() {
  const all = useMemo(() => (LOGS_MOCK_ROWS as ILogsData[]).filter((r) => !!r.entityType && r.entityType in LOG_ENTITY_TYPES), []);
  const [picked, setPicked] = usePersistentState<string[]>("logs:picked", []);
  const [type, setType] = usePersistentState("logs:type", ALL);
  const [service, setService] = usePersistentState("logs:service", ALL);
  const [through, setThrough] = usePersistentState("logs:through", ALL);

  const rows = all.filter(
    (r) =>
      (!picked.length || picked.includes(nameOf(r))) &&
      (type === ALL || typeOf(r) === type) &&
      (service === ALL || serviceOf(r) === service) &&
      (through === ALL || throughOf(r) === through),
  );
  const narrowed = picked.length > 0 || type !== ALL || service !== ALL || through !== ALL;
  const clearAll = () => { setPicked([]); setType(ALL); setService(ALL); setThrough(ALL); };

  const entities = useMemo(() => {
    const seen = new Map<string, ILogsData>();
    all.forEach((r) => { const n = nameOf(r); if (n && !seen.has(n)) seen.set(n, r); });
    return [...seen.entries()].map(([n, r]) => ({ id: n, name: n, meta: [{ value: typeOf(r) }, ...(r.entityId && r.entityId !== n ? [{ value: r.entityId }] : [])] }));
  }, [all]);

  const filters: BarFilter[] = [
    { key: "type", label: "Entity type", value: type, onChange: setType, options: optionsOf(all, typeOf, "All entity types") },
    { key: "service", label: "Service", value: service, onChange: setService, options: optionsOf(all, serviceOf, "All services") },
    { key: "through", label: "Through", value: through, onChange: setThrough, options: optionsOf(all, throughOf, "Anywhere") },
  ];

  const download = () =>
    exportCsv(
      "logs.csv",
      ["Entity", "Entity ID", "Entity type", "Service", "Change", "From", "To", "Through", "User", "Date & time"],
      rows.map((r) => [nameOf(r), r.entityId ?? "", typeOf(r), serviceOf(r), logActionLabel(r), r.previousValue || r.from || "", r.value || r.to || "", throughOf(r), r.userName || r.userId || "", r.timestamp || r.changedAt || ""]),
      "logs",
    );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Logs" subtitle="Every change on this account: who made it, from where, and what it was before" />
        <AppTaskbar
          showDateRange
          filters={filters}
          searchSlot={<MultiSearchPicker items={entities} selected={picked} onChange={setPicked} noun="entities" placeholder="Search campaigns, keywords, automations…" />}
        />
        <div>
          <DataTableToolbar searchValue="" onSearchChange={() => {}} hideSearch onDownload={download} />
          <LogsTable
            rows={rows}
            empty={
              narrowed ? (
                <TableEmpty colSpan={8} kind="filtered" title="No changes match" tip="Clear the search and filters in the page bar to see every change." action={{ label: "Clear all", onClick: clearAll }} />
              ) : (
                <TableEmpty colSpan={8} title="No changes yet" tip="Edits to campaigns, bids, budgets and automations show up here as they happen." />
              )
            }
          />
        </div>
      </div>
    </AppLayout>
  );
}
