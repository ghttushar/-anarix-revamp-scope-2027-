import { ChangeChip } from "@/components/profitability/ChangeChip";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { Group, Specimen, StateRow } from "@/components/design-system/Specimen";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { TableCell, Table, TableBody, TableRow } from "@/components/ui/table";

const usd = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const VS = "Nov 17 – 30";
const chip = (metric: string, current: number, previous: number) => <ChangeChip size="xs" metric={metric} current={current} previous={previous} format={usd} vs={VS} />;

/** A figure in a table cell, as the products table and the P&L draw it. */
function Cell({ value, previous, delta }: { value: string; previous?: string; delta: number }) {
  return (
    <div data-table-frame data-table-natural className="w-44 overflow-hidden rounded-lg border border-border bg-card">
      <Table variant="primary">
        <TableBody>
          <TableRow>
            <TableCell className="text-right">
              <div className="flex flex-col items-end">
                <span className="text-foreground">{value}</span>
                {previous && (
                  <span data-delta className="whitespace-nowrap text-xs leading-tight tabular-nums">
                    <span className="text-2xs text-muted-foreground">vs </span>
                    <span className="font-medium text-foreground/75">{previous}</span>
                  </span>
                )}
                <DeltaBadge value={delta} />
              </div>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}

/** Impact's cell: before → after, the change under the new value (ImpactTable). */
function Before({ before, after, delta }: { before: string; after: string; delta: number }) {
  const tone = delta === 0 ? "text-muted-foreground" : delta > 0 ? "text-success" : "text-destructive";
  return (
    <div className="grid w-48 grid-cols-[minmax(0,1fr)_10px_minmax(0,1fr)] items-center gap-x-1.5 text-[15px] tabular-nums">
      <span className="truncate text-right text-muted-foreground">{before}</span>
      <span className="text-center text-2xs text-muted-foreground/40">→</span>
      <span className="truncate text-right font-medium text-foreground">{after}</span>
      <span data-delta className={`col-start-3 whitespace-nowrap text-right text-[12px] font-semibold leading-3 tabular-nums ${tone}`}>
        {delta === 0 ? "±" : delta > 0 ? "+" : "−"}{Math.abs(delta).toFixed(1)}%
      </span>
    </div>
  );
}

export default function Deltas() {
  return (
    <>
      <Group title="Beside a label" note="KPI cards and breakdowns. Green is good for that metric, red is bad, so a cost going up is red. The tooltip gives the earlier value.">
        <StateRow
          name="Every result"
          states={[
            { state: "Up, good", node: chip("gmv", 124784, 117278) },
            { state: "Down, bad", node: chip("gmv", 98120, 105400) },
            { state: "Up, bad (a cost)", node: chip("adCost", 9120, 8210) },
            { state: "Down, good (a cost)", node: chip("adCost", 7480, 8210) },
            { state: "No change", node: chip("gmv", 1000, 1000) },
            { state: "New (nothing before)", node: chip("gmv", 1200, 0) },
            { state: "With its tooltip", tips: true, node: chip("gmv", 124784, 117278) },
          ]}
        />
      </Group>
      <Group title="Under a value" note="Table cells when Deltas is on.">
        <Specimen name="Up"><Cell value="$12,453.87" delta={6.4} /></Specimen>
        <Specimen name="Down"><Cell value="$2,847.32" delta={-2.1} /></Specimen>
        <Specimen name="With the compared value" note="When Compare is on"><Cell value="$12,453.87" previous="$11,704.77" delta={6.4} /></Specimen>
      </Group>
      <Group title="Before and after" note="Impact tables.">
        <Specimen name="Up"><Before before="$1,204" after="$1,386" delta={15.1} /></Specimen>
        <Specimen name="Down"><Before before="$1,204" after="$1,022" delta={-15.1} /></Specimen>
        <Specimen name="No change"><Before before="48" after="48" delta={0} /></Specimen>
      </Group>
      <Group title="KPI strip" note="Above the performance chart. The short line is the metric's color in that chart.">
        <Specimen wide name="Up, down and no change">
          <div className="overflow-hidden rounded-lg shadow-card">
            <InlineKPIStrip
              items={[
                { label: "Ad Spend", value: 8456, previousValue: 7235, format: "currency" },
                { label: "Ad Sales", value: 38235, previousValue: 32457, format: "currency" },
                { label: "ROAS", value: 4.52, previousValue: 4.9, format: "decimal" },
                { label: "Orders", value: 1204, previousValue: 1204, format: "number" },
              ]}
            />
          </div>
        </Specimen>
      </Group>
    </>
  );
}
