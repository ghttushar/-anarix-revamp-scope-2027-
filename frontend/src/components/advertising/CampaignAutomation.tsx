import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDays, addHours, format, nextMonday, setHours, startOfHour } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { TableEmpty } from "@/components/kit/EmptyState";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { LogsTable } from "@/components/tables/LogsTable";
import { appliedRules } from "@/data/mockRules";
import { toast } from "@/lib/toast";
import { LOGS_MOCK_ROWS } from "@legacy/constants/logs-mock";
import { LOG_ENTITY_TYPES } from "@legacy/constants/logs.constants";
import type { ILogsData } from "@legacy/interfaces/logs/logs.interface";

/** When a rule on this schedule runs next (sample data: from now, in the account's time). */
function nextRun(frequency: string, now = new Date()) {
  if (frequency === "Hourly") return addHours(startOfHour(now), 1);
  if (frequency === "Weekly") return setHours(startOfHour(nextMonday(now)), 8);
  return setHours(startOfHour(addDays(now, 1)), 7);
}

/**
 * Campaign › Automation: the rules that act on this campaign. The switch turns a rule on or off for this campaign
 * only; the name opens the rule's run history (Automation › Applied Rules › a rule).
 */
export function CampaignAutomation() {
  const navigate = useNavigate();
  const rules = useMemo(() => appliedRules.filter((r) => r.entityLabel === "campaigns" && r.status !== "draft" && r.status !== "ended"), []);
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(rules.map((r) => [r.id, r.status === "active"])));

  const toggle = (id: string, name: string, v: boolean) => {
    setOn((s) => ({ ...s, [id]: v }));
    toast.success(v ? `${name} runs on this campaign again` : `${name} paused for this campaign`, { action: { label: "Undo", onClick: () => setOn((s) => ({ ...s, [id]: !v })) } });
  };

  return (
    <div>
      <DataTableToolbar searchValue="" onSearchChange={() => {}} hideSearch primaryAction={{ label: "Add automation", write: true, onClick: () => navigate("/advertising/rules/agents") }} />
      <div data-table-frame className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead className="w-40">Automation Status</TableHead>
              <TableHead>Automation Name</TableHead>
              <TableHead>Automation Type</TableHead>
              <TableHead>Schedule</TableHead>
              <TableHead>Next Execution</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.length === 0 ? (
              <TableEmpty colSpan={5} title="No automations on this campaign" tip="Automations watch the campaign and adjust bids and budgets for you." action={{ label: "Add automation", onClick: () => navigate("/advertising/rules/agents") }} />
            ) : rules.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <Switch checked={on[r.id]} onCheckedChange={(v) => toggle(r.id, r.name, v)} aria-label={`Run ${r.name} on this campaign`} />
                </TableCell>
                <TableCell>
                  <button className="text-sm font-medium text-primary-text hover:underline" onClick={() => navigate(`/advertising/rules/edit/${r.id}`)}>{r.name}</button>
                </TableCell>
                <TableCell className="text-muted-foreground">{r.ruleType}</TableCell>
                <TableCell className="text-muted-foreground">{r.frequency}</TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {on[r.id] ? format(nextRun(r.frequency), "dd MMM yyyy, HH:mm") : <span className="text-faint">Paused</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/** Campaign › History: every change to this campaign and what sits in it (the Logs table, scoped to the campaign). */
export function CampaignHistory({ campaignName }: { campaignName: string }) {
  const rows = useMemo(
    () =>
      (LOGS_MOCK_ROWS as ILogsData[])
        .filter((r) => !!r.entityType && r.entityType in LOG_ENTITY_TYPES && !r.bulkChanges?.length)
        .slice(0, 24)
        .map((r) => ({ ...r, campaignName, ...(r.entityType === "CAMPAIGN" ? { entityName: campaignName } : {}) })),
    [campaignName],
  );
  return (
    <div>
      <LogsTable rows={rows} empty={<TableEmpty colSpan={8} title="No changes yet" tip="Edits to this campaign's bids, budgets and targets show up here as they happen." />} />
    </div>
  );
}
