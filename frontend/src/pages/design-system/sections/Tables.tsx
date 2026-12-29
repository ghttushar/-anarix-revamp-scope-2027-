import { useState, type ComponentProps } from "react";
import { Check } from "lucide-react";
import { TagsProvider } from "@/contexts/TagsContext";
import { CampaignBulkActions } from "@/components/advertising/CampaignBulkActionsBar";
import { DataTableToolbar, UnsavedEditsQuestion } from "@/components/advertising/DataTableToolbar";
import { Group, Specimen, type Step } from "@/components/design-system/Specimen";
import { noop, PRODUCT_ITEMS } from "@/components/design-system/samples";
import { TableEmpty } from "@/components/kit";
import { ProductThumb } from "@/components/kit/ProductThumb";
import { StatusBadge } from "@/components/status/StatusBadge";
import { CampaignTable } from "@/components/tables/CampaignTable";
import { GroupHeaderRow } from "@/components/tables/groupRows";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mockCampaigns } from "@/data/mockCampaigns";
import { COLUMN_DEFS, FILTER_FIELDS, SORTABLE_FIELDS } from "@/lib/adTableConfig";
import type { FilterRule } from "@/lib/tableFilters";
import type { Campaign } from "@/types/campaign";

const ROWS = mockCampaigns.slice(0, 5);
const COLS = COLUMN_DEFS.campaigns;
const FILTERS: FilterRule[] = [
  { id: "f1", field: "Spend", operator: "is greater than", value: "500" },
  { id: "f2", field: "Campaign Status", operator: "is", value: "Live" },
];
type Toolbar = Partial<ComponentProps<typeof DataTableToolbar>>;

/** The table toolbar with every tool on it. */
function Tools({ filters = [], hidden = [], sort = null, deltas = false, ...rest }: Toolbar & { filters?: FilterRule[]; hidden?: string[]; sort?: string | null; deltas?: boolean }) {
  const [applied, setApplied] = useState(filters);
  const [off, setOff] = useState(() => new Set(hidden));
  const [order, setOrder] = useState(() => COLS.map((c) => c.id));
  const [by, setBy] = useState<{ field: string | null; dir: "asc" | "desc" }>({ field: sort, dir: "asc" });
  const [on, setOn] = useState(deltas);
  return (
    <DataTableToolbar
      searchValue=""
      onSearchChange={noop}
      searchPlaceholder="Search campaigns…"
      showViewToggle
      onViewModeChange={noop}
      filterFields={FILTER_FIELDS.campaigns}
      activeFilters={applied}
      onFiltersChange={setApplied}
      columns={order.map((id) => COLS.find((c) => c.id === id)!).map((c) => ({ ...c, visible: !off.has(c.id) }))}
      onColumnToggle={(id) => setOff((s) => { const next = new Set(s); if (!next.delete(id)) next.add(id); return next; })}
      onReorderColumns={setOrder}
      onSelectAllColumns={() => setOff(new Set())}
      onClearAllColumns={() => setOff(new Set(COLS.map((c) => c.id)))}
      sortableFields={SORTABLE_FIELDS.campaigns}
      sortField={by.field}
      sortDirection={by.dir}
      onSortChange={(field, dir) => setBy({ field, dir })}
      showDeltas={on}
      onShowDeltasChange={setOn}
      onUploadClick={noop}
      onDownload={noop}
      {...rest}
    />
  );
}

const CREATE: Toolbar["primaryAction"] = { label: "Create campaign", onClick: noop, write: true };
const SAVE: Toolbar["primaryAction"] = { label: "Save changes", icon: Check, write: true, onClick: noop, progress: {} };
const editTools = (selected: string[]): Toolbar => ({
  viewMode: "edit",
  hideSearch: true,
  primaryAction: SAVE,
  selection: { count: selected.length, total: 48, onClear: noop, onSelectAll: noop },
  editActions: <CampaignBulkActions selectedIds={selected} onBulkUpdate={noop} />,
});

function Campaigns({ rows = ROWS, selected = [], edited = [], ...rest }: Partial<ComponentProps<typeof CampaignTable>> & { rows?: Campaign[]; selected?: string[]; edited?: string[] }) {
  const [ids, setIds] = useState(() => new Set(selected));
  return (
    <div data-table-natural>
      <CampaignTable campaigns={rows} selectedIds={ids} onSelectionChange={setIds} editedIds={new Set(edited)} {...rest} />
    </div>
  );
}

function Primary() {
  return (
    <Group title="1. Primary" note="Every page's main table: sticky first column, sort and pin in the heads, totals, and pages under it. It fills the screen; here it's cut to five rows.">
      <Specimen wide name="Table with its toolbar">
        <div className="space-y-2">
          <Tools primaryAction={CREATE} />
          <Campaigns onRowClick={noop} />
        </div>
      </Specimen>
      <Specimen wide name="Heads and rows" note="Sorted by Spend, Budget pinned, second row under the pointer, deltas on" open={['th:nth-child(6) button[title="Pin column"]', { hover: "tbody tr:nth-child(2)" }]}>
        <Campaigns rows={ROWS.slice(0, 3)} onRowClick={noop} sortField="spend" sortDirection="desc" onSortChange={noop} showDeltas />
      </Specimen>
      <Specimen wide name="Edit mode" note="Two rows ticked, the third edited. The first is under the pointer." open={{ hover: "tbody tr:nth-child(1)" }}>
        <div className="space-y-2">
          <Tools {...editTools([ROWS[0].id, ROWS[1].id])} />
          <Campaigns viewMode="edit" selected={[ROWS[0].id, ROWS[1].id]} edited={[ROWS[2].id]} rows={ROWS.slice(0, 4)} />
        </div>
      </Specimen>
      <Specimen wide name="With vertical lines" note="Preferences, off by default">
        <div data-table-lines="on"><Campaigns rows={ROWS.slice(0, 3)} /></div>
      </Specimen>
    </Group>
  );
}

const PRODUCTS = PRODUCT_ITEMS.slice(0, 5).map((p, i) => ({ ...p, price: ["$79.99", "$149.99", "$89.99", "$39.99", "$24.99"][i], stock: ["2,340", "890", "1,560", "4,560", "6,780"][i] }));

function Compact() {
  const [ids, setIds] = useState(() => new Set([PRODUCTS[1].id]));
  return (
    <Group title="2. Compact" note="Pickers and side by side tables: the same look, tighter, with no column tools.">
      <Specimen name="Picker table" note="Not selected, selected, hover" className="w-[720px]" open={{ hover: "tbody tr:nth-child(3)" }}>
        <div data-table-frame className="overflow-hidden rounded-lg border border-border bg-card">
          <Table variant="compact">
            <TableHeader>
              <TableRow><TableHead className="w-10"><Checkbox checked="indeterminate" aria-label="Select all" /></TableHead><TableHead>Product</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Price</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {PRODUCTS.map((p) => (
                <TableRow key={p.id} data-state={ids.has(p.id) ? "selected" : undefined}>
                  <TableCell><Checkbox checked={ids.has(p.id)} onCheckedChange={() => setIds((s) => { const n = new Set(s); if (!n.delete(p.id)) n.add(p.id); return n; })} aria-label={p.name} /></TableCell>
                  <TableCell><span className="flex items-center gap-2"><ProductThumb src={p.image} info={{ name: p.name }} className="h-7 w-7" /><span className="max-w-[340px] truncate">{p.name}</span></span></TableCell>
                  <TableCell className="text-right">{p.stock}</TableCell>
                  <TableCell className="text-right">{p.price}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Specimen>
    </Group>
  );
}

function Secondary() {
  return (
    <Group title="3. Secondary" note="Supporting tables: inside a dialog, or two next to each other. Plain heads, natural height.">
      <Specimen name="Table in a dialog" className="w-[640px]" open={{ hover: "tbody tr:nth-child(2)" }}>
        <div data-table-frame className="overflow-hidden rounded-lg border border-border bg-card">
          <Table variant="secondary">
            <TableHeader><TableRow><TableHead>Campaign</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Before</TableHead><TableHead className="text-right">After</TableHead></TableRow></TableHeader>
            <TableBody>
              {ROWS.slice(0, 4).map((c, i) => (
                <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell><StatusBadge status={i === 2 ? "paused" : "live"} variant="mark" /></TableCell><TableCell className="text-right">$1.{20 + i}</TableCell><TableCell className="text-right">$1.{32 + i}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Specimen>
      <Specimen name="Grouped rows" note="Group by puts a small heading over each group" className="w-[640px]">
        <div data-table-frame className="overflow-hidden rounded-lg border border-border bg-card">
          <Table variant="secondary">
            <TableHeader><TableRow><TableHead>Campaign</TableHead><TableHead className="text-right">Spend</TableHead></TableRow></TableHeader>
            <TableBody>
              <GroupHeaderRow label="Live" count={2} colSpan={2} noun="campaign" />
              {ROWS.slice(0, 2).map((c) => <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell className="text-right">${c.spend.toLocaleString()}</TableCell></TableRow>)}
              <GroupHeaderRow label="Paused" count={1} colSpan={2} noun="campaign" />
              {ROWS.slice(2, 3).map((c) => <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell className="text-right">${c.spend.toLocaleString()}</TableCell></TableRow>)}
            </TableBody>
          </Table>
        </div>
      </Specimen>
      <Specimen name="No rows" className="w-[640px]">
        <div data-table-frame className="overflow-hidden rounded-lg border border-border bg-card">
          <Table variant="secondary">
            <TableHeader><TableRow><TableHead>Campaign</TableHead><TableHead className="text-right">Spend</TableHead></TableRow></TableHeader>
            <TableBody><TableEmpty colSpan={2} kind="filtered" action={{ label: "Clear filters", onClick: noop }} /></TableBody>
          </Table>
        </div>
      </Specimen>
    </Group>
  );
}

function Menu({ name, note, open, ...tools }: { name: string; note?: string; open: Step | Step[] } & ComponentProps<typeof Tools>) {
  return <Specimen name={name} note={note} open={open} surfaceOnly className="min-w-[220px]"><Tools {...tools} /></Specimen>;
}

function ToolbarTools() {
  return (
    <Group title="Toolbar" note="One toolbar for every table. The tools keep this order; a table only switches them on or off.">
      <Specimen wide name="Everything on" note="Deltas on, grouped, two filters applied. The filters get their own row.">
        <Tools primaryAction={CREATE} filters={FILTERS} sort={SORTABLE_FIELDS.campaigns[0].id} deltas />
      </Specimen>
      <Specimen wide name="View switch and picker search">
        <Tools view={{ value: "products", onChange: noop, items: [{ value: "products", label: "Products" }, { value: "orders", label: "Orders" }] }} picker={{ items: PRODUCT_ITEMS, selected: [], onChange: noop, noun: "products" }} />
      </Specimen>
      <Specimen wide name="Edit mode, nothing ticked yet" note="Bulk actions stay dimmed until a row is ticked"><Tools {...editTools([])} /></Specimen>
    </Group>
  );
}

function ToolMenus() {
  const ticked = [ROWS[0].id, ROWS[1].id];
  return (
    <Group title="What each tool opens">
      <Menu name="Group by" open='[aria-label="Group by"]' sort={SORTABLE_FIELDS.campaigns[0].id} />
      <Menu name="Filter · Empty" open='[aria-label="Filter"]' />
      <Menu name="Filter · Two rules" open='[aria-label="Filter"]' filters={FILTERS} />
      <Menu name="Columns" note="Tick to show, drag to arrange" open='[aria-label="Columns"]' hidden={["totalBudget", "ctr"]} />
      <Menu name="Export" open='[aria-label="Export CSV"]' />
      <Menu name="Export · With filters applied" open='[aria-label="Export CSV"]' filters={FILTERS} />
      <Menu name="Status" note="Edit mode" open='[aria-label="Set status"]' {...editTools(ticked)} />
      <Menu name="Tag" note="Edit mode. The second tag is under the pointer." open={['[aria-label="Tag"]', { hover: ".max-h-\\[200px\\] > div:nth-child(2)" }]} {...editTools(ticked)} />
      <Menu name="Tag · Creating one" open={['[aria-label="Tag"]', { type: '[aria-label="Search the tags to create a tag"]', value: "Black Friday" }]} {...editTools(ticked)} />
      <Menu name="End date" note="Edit mode" open='[aria-label="End date"]' {...editTools(ticked)} />
      <Menu name="Daily budget" note="Edit mode. Total budget opens the same one." open='[aria-label="Daily budget"]' {...editTools(ticked)} />
      <Menu name="Leaving edit mode" open='[aria-label="Save & exit edit mode"]' {...editTools(ticked)} />
      <Specimen name="Clicking away with unsaved edits" open="button" surfaceOnly className="w-[384px]">
        <AlertDialog>
          <AlertDialogTrigger asChild><Button size="xs">Open</Button></AlertDialogTrigger>
          <AlertDialogContent className="max-w-sm"><UnsavedEditsQuestion onDiscard={noop} onSave={noop} /></AlertDialogContent>
        </AlertDialog>
      </Specimen>
    </Group>
  );
}

export default function Tables() {
  return (
    <TagsProvider>
      <Primary />
      <Compact />
      <Secondary />
      <ToolbarTools />
      <ToolMenus />
    </TagsProvider>
  );
}
