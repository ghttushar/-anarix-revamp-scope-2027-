import { useState } from "react";
import { AreaChart, BarChart3, ChevronDown, LineChart } from "lucide-react";
import { BarChip, BarIconButton, BarSearch, BarSegmented, FilterButton, MultiSearchPicker, ProductSearchPicker, type BarOption } from "@/components/bars";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { Field } from "@/components/kit";
import { Group, Live, Specimen, StateRow, type Step } from "@/components/design-system/Specimen";
import { noop, PICKER_PRODUCTS, PRODUCT_ITEMS } from "@/components/design-system/samples";
import { AnxColumns, AnxDelta, AnxEdit } from "@/components/icons";
import { ScrubInput } from "@/components/motion/ScrubInput";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SELECT_CONTENT_CLASS, SELECT_ITEM_CLASS, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { VIZ } from "@/lib/constants/metrics";
import { cn } from "@/lib/utils";

const FREQUENCY: BarOption[] = ["Daily", "Weekly", "Monthly"].map((v) => ({ value: v, label: v }));
const METRICS: BarOption[] = [
  { value: "spend", label: "Ad Spend", color: VIZ.violet }, { value: "sales", label: "Ad Sales", color: VIZ.teal }, { value: "roas", label: "ROAS", color: VIZ.orange },
  { value: "clicks", label: "Clicks", color: VIZ.azure }, { value: "orders", label: "Orders", color: VIZ.deepTeal },
];
const CAMPAIGN_TYPES: BarOption[] = [
  "All types", "Sponsored Products", "Sponsored Brands", "Sponsored Display", "Sponsored Videos", "Auto targeting", "Manual targeting", "Brand defense", "Competitor targeting",
].map((v) => ({ value: v, label: v }));

function Buttons() {
  return (
    <Group title="Buttons">
      <Specimen name="Primary"><Button size="xs">Create campaign</Button></Specimen>
      <Specimen name="Ghost"><Button size="xs" variant="ghost">Reset</Button></Specimen>
      <Specimen name="Text"><Button size="xs" variant="text">Cancel</Button></Specimen>
    </Group>
  );
}

const frequency = (disabled = false) => (
  <Live value="Daily">{(v, set) => <BarChip label="Frequency" value={v} onChange={set} options={FREQUENCY} disabled={disabled} />}</Live>
);

function Dropdowns() {
  return (
    <Group title="Dropdown chips" note="How a bar shows a setting: its name in grey, the choice in primary. Outlined on the page, plain inside a card.">
      <StateRow
        name="One choice"
        states={[
          { state: "Rest", node: frequency() },
          { state: "Hover", open: { hover: "button" }, node: frequency() },
          { state: "Open", open: "button", node: frequency() },
          { state: "Disabled", node: frequency(true) },
          { state: "Nothing chosen", node: <BarChip label="Compare" value="None" onChange={noop} options={["None", "Previous period"].map((v) => ({ value: v, label: v }))} /> },
        ]}
      />
      <StateRow
        name="Several choices"
        states={[
          {
            state: "Open, with a limit",
            open: "button",
            node: <Live value={["spend", "sales"]}>{(v, set) => <BarChip multiple label="Metrics" value={v} onChange={set} options={METRICS} max={4} />}</Live>,
          },
          {
            state: "Open, limit reached",
            open: "button",
            node: <BarChip multiple label="Metrics" value={["spend", "sales", "roas"]} onChange={noop} options={METRICS} max={3} />,
          },
          {
            state: "Open, a long list gets a search",
            open: "button",
            node: <Live value="Sponsored Products">{(v, set) => <BarChip label="Campaign type" value={v} onChange={set} options={CAMPAIGN_TYPES} />}</Live>,
          },
        ]}
      />
    </Group>
  );
}

function IconTools() {
  return (
    <Group title="Icon tools" note="Actions in a bar. In a table toolbar each one also shows its name.">
      <StateRow
        name="Icon only"
        states={[
          { state: "Rest", node: <BarIconButton icon={AnxColumns} label="Columns" /> },
          { state: "Hover", open: { hover: "button" }, node: <BarIconButton icon={AnxColumns} label="Columns" /> },
          { state: "On", node: <BarIconButton icon={AnxDelta} label="Hide deltas" active /> },
          { state: "With a count", node: <BarIconButton icon={AnxColumns} label="Filter" active badge={2} /> },
          { state: "Disabled", node: <BarIconButton icon={AnxColumns} label="Columns" disabled /> },
        ]}
      />
      <StateRow
        name="With its name"
        states={[
          { state: "Rest", node: <BarIconButton icon={AnxEdit} label="Edit table" name="Edit" /> },
          { state: "Hover", open: { hover: "button" }, node: <BarIconButton icon={AnxEdit} label="Edit table" name="Edit" /> },
          { state: "On, with its value", node: <BarIconButton icon={AnxColumns} label="Group by" name="Group by" value="Units" active /> },
          { state: "Editing", node: <BarIconButton icon={AnxEdit} label="Save and exit edit mode" name="Save" active tone="success" /> },
          { state: "Disabled", node: <BarIconButton icon={AnxEdit} label="Edit table" name="Edit" disabled /> },
        ]}
      />
    </Group>
  );
}

const TABS = [{ value: "a", label: "Campaigns" }, { value: "b", label: "Ad groups" }, { value: "c", label: "Keywords", count: 128 }];

function Switchers() {
  return (
    <Group title="Tabs and switches">
      <Specimen name="Tabs" note="Selected, hover, not selected" open={{ hover: '[role="tab"]:nth-of-type(2)' }} className="w-[420px]">
        <Live value="a">{(v, set) => <UnderlineTabs tabs={TABS} value={v} onChange={set} />}</Live>
      </Specimen>
      <Specimen name="Segmented switch" note="Selected, hover, not selected" open={{ hover: '[role="radio"]:nth-of-type(2)' }}>
        <Live value="day">
          {(v, set) => <BarSegmented value={v} onChange={set} items={[{ value: "day", label: "Daily" }, { value: "week", label: "Weekly" }, { value: "month", label: "Monthly" }]} />}
        </Live>
      </Specimen>
      <Specimen name="Segmented switch · Icons">
        <Live value="line">
          {(v, set) => (
            <BarSegmented iconOnly value={v} onChange={set} items={[{ value: "line", label: "Line", icon: LineChart }, { value: "bar", label: "Bar", icon: BarChart3 }, { value: "area", label: "Area", icon: AreaChart }]} />
          )}
        </Live>
      </Specimen>
    </Group>
  );
}

function MenuRows() {
  return (
    <Group title="Menus">
      <Specimen name="Menu · Open" note="Rest, hover, selected, disabled, and a submenu" open={['button[aria-haspopup="menu"]', { focus: '[data-row="hover"]' }]}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="xs" variant="ghost">Actions <ChevronDown /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel>Campaign</DropdownMenuLabel>
            <DropdownMenuItem>Duplicate <DropdownMenuShortcut>⌘D</DropdownMenuShortcut></DropdownMenuItem>
            <DropdownMenuItem data-row="hover">Rename (hover)</DropdownMenuItem>
            <DropdownMenuCheckboxItem checked>Show archived (selected)</DropdownMenuCheckboxItem>
            <DropdownMenuItem disabled>Restore (disabled)</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuSub open>
              <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Brand defense</DropdownMenuItem>
                <DropdownMenuItem>Holiday</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      </Specimen>
      <Specimen name="Select · Closed" className="w-52">
        <Select defaultValue="30"><SelectTrigger className="h-[var(--k-control-h)] text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="30">Last 30 days</SelectItem></SelectContent></Select>
      </Specimen>
      <Specimen name="Select · Open list" note="Selected, hover, not selected, disabled" open={{ focus: '[data-row="hover"]' }}>
        <div className={cn(SELECT_CONTENT_CLASS, "w-52 p-1")}>
          <div data-state="checked" className={SELECT_ITEM_CLASS}>Last 30 days</div>
          <div data-row="hover" className={SELECT_ITEM_CLASS}>Last 60 days</div>
          <div className={SELECT_ITEM_CLASS}>Last 90 days</div>
          <div data-disabled="" className={SELECT_ITEM_CLASS}>All time</div>
        </div>
      </Specimen>
    </Group>
  );
}

const label = "flex items-center gap-2 text-xs text-foreground";
function Selection() {
  return (
    <Group title="Checkbox, radio and switch">
      <StateRow
        name="Checkbox"
        states={[
          { state: "Not selected", node: <Checkbox aria-label="Example" /> },
          { state: "Hover", open: { hover: "button" }, node: <Checkbox aria-label="Example" /> },
          { state: "Focus", open: { focus: "button" }, node: <Checkbox aria-label="Example" /> },
          { state: "Selected", node: <Checkbox checked aria-label="Example" /> },
          { state: "Some selected", node: <Checkbox checked="indeterminate" aria-label="Example" /> },
          { state: "Disabled", node: <div className="flex gap-3"><Checkbox disabled aria-label="Example" /><Checkbox checked disabled aria-label="Example" /></div> },
        ]}
      />
      <StateRow
        name="Radio"
        states={[
          { state: "Selected and not selected", node: <RadioGroup defaultValue="a" className="flex gap-4"><label className={label}><RadioGroupItem value="a" /> Down only</label><label className={label}><RadioGroupItem value="b" /> Up and down</label></RadioGroup> },
          { state: "Disabled", node: <RadioGroup defaultValue="a" disabled className="flex gap-4"><RadioGroupItem value="a" aria-label="Example" /><RadioGroupItem value="b" aria-label="Example" /></RadioGroup> },
        ]}
      />
      <StateRow
        name="Switch"
        states={[
          { state: "Off", node: <Switch aria-label="Example" /> },
          { state: "On", node: <Switch checked aria-label="Example" /> },
          { state: "Focus", open: { focus: "button" }, node: <Switch checked aria-label="Example" /> },
          { state: "Disabled", node: <div className="flex gap-3"><Switch disabled aria-label="Example" /><Switch checked disabled aria-label="Example" /></div> },
        ]}
      />
      <StateRow
        name="Tag"
        states={[
          { state: "Rest", node: <Chip>Holiday</Chip> },
          { state: "Selected", node: <Chip variant="primary">Holiday</Chip> },
          { state: "Removable", node: <Chip variant="primary" removable>Holiday</Chip> },
        ]}
      />
    </Group>
  );
}

const input = "h-[var(--k-control-h)] text-xs";
function Fields() {
  return (
    <Group title="Fields">
      <Specimen name="Empty, with a hint" className="w-56"><Field label="Campaign name" hint="Shown in every report"><Input className={input} placeholder="Name your campaign" /></Field></Specimen>
      <Specimen name="Hover" className="w-56" open={{ hover: "input" }}><Field label="Campaign name"><Input className={input} placeholder="Name your campaign" /></Field></Specimen>
      <Specimen name="Focus" className="w-56" open={{ focus: "input" }}><Field label="Campaign name"><Input className={input} defaultValue="Brand Awareness Q1" /></Field></Specimen>
      <Specimen name="Filled" className="w-56"><Field label="Campaign name"><Input className={input} defaultValue="Brand Awareness Q1" /></Field></Specimen>
      <Specimen name="Error" className="w-56"><Field label="Daily budget" error="Enter $1.00 or more"><Input className={input} defaultValue="0.40" /></Field></Specimen>
      <Specimen name="Disabled" className="w-56"><Field label="Campaign name"><Input className={input} defaultValue="Brand Awareness Q1" disabled /></Field></Specimen>
      <Specimen name="Number you can drag" note="Drag the handle, or type" className="w-40"><Field label="Bid"><Live value={0.75 as number | undefined}>{(v, set) => <ScrubInput value={v} onChange={set} step={0.05} min={0} aria-label="Bid" />}</Live></Field></Specimen>
      <Specimen name="Long text" className="w-72"><Field label="Note" optional><Textarea className="text-xs" placeholder="Add a note" /></Field></Specimen>
    </Group>
  );
}

const picker = (selected: string[]) => (
  <Live value={selected}>{(v, set) => <MultiSearchPicker items={PRODUCT_ITEMS} selected={v} onChange={set} noun="products" placeholder="Search products…" />}</Live>
);

const productPicker = (
  <Live value={[] as string[]}>{(v, set) => <ProductSearchPicker products={PICKER_PRODUCTS} selected={v} onChange={set} />}</Live>
);

const FIELDS = ["GMV", "Net Profit", "Margin", "Units", "Status"];
function FilterDemo({ open }: { open?: Step | Step[] }) {
  const [rules, setRules] = useState([{ id: "1", field: "GMV", operator: "is greater than", value: "500" }, { id: "2", field: "Status", operator: "is", value: "Live" }]);
  return (
    <Specimen name="Filters chip · Open" note="On a page bar" open={open}>
      <FilterButton variant="chip" fields={FIELDS} value={rules} onChange={setRules} showApplied={false} />
    </Specimen>
  );
}

function SearchAndFilter() {
  return (
    <Group title="Search and filters">
      <StateRow
        name="Search"
        states={[
          { state: "Collapsed", node: <BarSearch value="" onChange={noop} placeholder="Search campaigns…" /> },
          { state: "Hover", open: { hover: "[data-bar-search]" }, node: <BarSearch value="" onChange={noop} placeholder="Search campaigns…" /> },
          { state: "Expanded", open: [{ focus: "input" }, { focus: "[data-bar-search]" }], node: <BarSearch value="" onChange={noop} placeholder="Search campaigns…" /> },
          { state: "With text", node: <Live value="summer">{(v, set) => <BarSearch value={v} onChange={set} placeholder="Search campaigns…" />}</Live> },
        ]}
      />
      <StateRow
        name="Search that picks several"
        states={[
          { state: "Collapsed", node: picker([]) },
          { state: "Open", open: { focus: "input" }, node: picker([PRODUCT_ITEMS[0].id, PRODUCT_ITEMS[2].id]) },
          { state: "Products by code or SKU", open: { focus: "input" }, node: productPicker },
          { state: "No match", open: [{ focus: "input" }, { type: "input", value: "blender" }], node: picker([]) },
        ]}
      />
      <FilterDemo open="button" />
      <Specimen wide name="Applied row" note="What's narrowing the page or table. Rest, and hover on the second chip." open={{ hover: "[data-applied-row] .group\\/chip:nth-of-type(2) > button" }}>
        <AppliedRow onAdd={noop} onClearAll={noop} className="max-w-3xl">
          <AppliedChip field="GMV" operator="is greater than" value="500" onEdit={noop} onRemove={noop} />
          <AppliedChip field="Status" operator="is" value="Live" onEdit={noop} onRemove={noop} />
          <AppliedChip value="Premium Wireless Earbuds Pro Max" onRemove={noop} />
        </AppliedRow>
      </Specimen>
    </Group>
  );
}

export default function Controls() {
  return (
    <>
      <Buttons />
      <Dropdowns />
      <IconTools />
      <Switchers />
      <MenuRows />
      <Selection />
      <Fields />
      <SearchAndFilter />
    </>
  );
}
