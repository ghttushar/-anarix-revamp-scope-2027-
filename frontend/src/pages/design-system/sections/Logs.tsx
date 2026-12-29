import { Group, Specimen } from "@/components/design-system/Specimen";
import { LogsTable } from "@/components/tables/LogsTable";
import { TableEmpty } from "@/components/kit/EmptyState";
import { noop } from "@/components/design-system/samples";
import LogsPage from "@/pages/settings/Logs";
import { LOGS_MOCK_ROWS } from "@legacy/constants/logs-mock";
import type { ILogsData } from "@legacy/interfaces/logs/logs.interface";

const ROWS = LOGS_MOCK_ROWS as ILogsData[];
const only = (id: string) => ROWS.filter((r) => r.logId === id);
const At = "/settings/logs";

const popup = (id: string) => <LogsTable rows={only(id)} />;

export default function Logs() {
  return (
    <>
      <Group title="Logs" note="Every change on the account. A row that has more to show carries a View link under its change.">
        <Specimen wide name="Page" at={At}><div data-table-natural><LogsPage /></div></Specimen>
      </Group>
      <Group title="Filters on the page bar" note="Each one lists what is in the logs.">
        <Specimen name="Entity type" surfaceOnly at={At} open="text=Entity type"><LogsPage /></Specimen>
        <Specimen name="Service" surfaceOnly at={At} open="text=Service"><LogsPage /></Specimen>
        <Specimen name="Through" surfaceOnly className="w-[300px]" at={At} open="text=Through"><LogsPage /></Specimen>
        <Specimen name="Search campaigns, keywords, automations" surfaceOnly className="w-[420px]" at={At} open={{ focus: '[data-app-taskbar] input[type="search"]' }}><LogsPage /></Specimen>
      </Group>
      <Group title="What the View links open">
        <Specimen name="View bulk edit" note="Every row of one bulk edit: searchable, paged." surfaceOnly className="w-[640px]" at={At} open="text=View bulk edit">{popup("mock-bulk")}</Specimen>
        <Specimen name="View created campaign" surfaceOnly className="w-[720px]" at={At} open="text=View created">{popup("mock-create")}</Specimen>
        <Specimen name="View created automation" surfaceOnly className="w-[720px]" at={At} open="text=View created">{popup("mock-create-rule")}</Specimen>
      </Group>
      <Group title="Empty">
        <Specimen wide name="No changes match" at={At}>
          <LogsTable rows={[]} empty={<TableEmpty colSpan={8} kind="filtered" title="No changes match" tip="Clear the search and filters in the page bar to see every change." action={{ label: "Clear filters", onClick: noop }} />} />
        </Specimen>
        <Specimen wide name="No changes yet" at={At}>
          <LogsTable rows={[]} empty={<TableEmpty colSpan={8} title="No changes yet" tip="Edits to campaigns, bids, budgets and automations show up here as they happen." />} />
        </Specimen>
      </Group>
    </>
  );
}
