import { useState } from "react";
import { CatalogProductsTable } from "@/components/catalog/CatalogProductsTable";
import { CogsUploadButton } from "@/components/cogs/CogsActions";
import { CostMethodChip, RecalcMark } from "@/components/cogs/shared";
import { OpportunityDetail } from "@/components/creative-lab/OpportunityDetail";
import { OpportunityList } from "@/components/creative-lab/OpportunityList";
import { StudioHome } from "@/components/creative-lab/StudioHome";
import { readLabStage } from "@/components/creative-lab/useLabState";
import { Group, Specimen, type Step } from "@/components/design-system/Specimen";
import { noop } from "@/components/design-system/samples";
import { catalogProducts } from "@/data/mockCatalog";
import { opportunities } from "@/data/mockCreativeLab";
import { cogsSkuOfProduct, COGS_SEED } from "@/data/mockCogs";
import { CollapsedPeek } from "@legacy/app/components/signals/common/collapsed-peek";
import type { ResizableColumn } from "@legacy/app/components/signals/common/resizable-column";
import { LegacyPage } from "@legacy/shell/legacy-page";

const PRODUCTS = catalogProducts.slice(0, 6);
const methodOf = (id: string) => COGS_SEED.settings[cogsSkuOfProduct(id) ?? ""]?.method ?? "PERIOD";
const fifoRow = PRODUCTS.findIndex((p) => methodOf(p.id) === "FIFO");
const periodRow = PRODUCTS.findIndex((p) => cogsSkuOfProduct(p.id) && methodOf(p.id) === "PERIOD");
const EDIT_COSTS = '[aria-label*="osts for"]';

function Products({ editing, only, ticked: start = [], showDeltas }: { editing?: boolean; only?: number; ticked?: string[]; showDeltas?: boolean }) {
  const [ticked, setTicked] = useState(() => new Set(start));
  const list = only === undefined ? PRODUCTS : [PRODUCTS[only]];
  return (
    <div data-table-natural>
      <CatalogProductsTable
        products={list}
        editing={editing}
        showDeltas={showDeltas}
        ticked={ticked}
        onTick={(ids, on) => setTicked((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; })}
      />
    </div>
  );
}

function Costs() {
  return (
    <Group title="Products table" note="Catalog. Costs are edited in the row: in edit mode the COGS chip unfolds the cost editor under its product.">
      <Specimen wide name="View"><Products /></Specimen>
      <Specimen wide name="Edit mode · Collapsed"><Products editing ticked={[PRODUCTS[1].id]} /></Specimen>
      <Specimen wide name="Cost editor expanded · Period" open={EDIT_COSTS}><Products editing only={periodRow} /></Specimen>
      <Specimen wide name="Cost editor expanded · FIFO" open={EDIT_COSTS}><Products editing only={fifoRow} /></Specimen>
      <Specimen name="Moving on with unsaved costs" surfaceOnly className="w-[512px]" open={[EDIT_COSTS, { type: '[data-table-natural] tr input[inputmode="decimal"]', value: "60" }, `tbody tr:last-child ${EDIT_COSTS}`]}><Products editing /></Specimen>
      <Specimen name="Cost method" note="Closed, open, and needing attention"><div className="flex items-center gap-3">
        <CostMethodChip method="PERIOD" value="$51.20" onClick={noop} />
        <CostMethodChip method="FIFO" value="$5.75" onClick={noop} open />
        <CostMethodChip method="FIFO" value="$5.75" onClick={noop} alert="Oversold" />
      </div></Specimen>
      <Specimen name="After saving a cost"><div className="flex items-center gap-4"><RecalcMark state="recalculating" /><RecalcMark state="updated" /></div></Specimen>
      <Specimen name="Upload costs" open="button" className="min-w-[220px]"><CogsUploadButton /></Specimen>
    </Group>
  );
}

function Studio({ id }: { id: string }) {
  return (
    <LegacyPage subHeader={false} fill themed>
      <div className="flex h-full"><OpportunityDetail productId={id} isWalmart={false} marketLabel="Amazon US" onClose={noop} onStageChange={noop} onBusyChange={noop} /></div>
    </LegacyPage>
  );
}

function Phase({ name, note, id, open }: { name: string; note?: string; id: string; open?: Step | Step[] }) {
  return <Specimen preview name={name} note={note} open={open} className="w-[960px]"><Studio id={id} /></Specimen>;
}

const COLLAPSED: ResizableColumn = { width: 320, collapsed: true, dragging: false, expand: noop, dragHandleProps: { onMouseDown: noop }, dragHandlePropsFrom: () => ({ onMouseDown: noop }) };

function CollapsedList() {
  return (
    <div style={{ height: 420 }}>
      <LegacyPage subHeader={false} fill themed>
        <div className="flex h-full">
          <CollapsedPeek col={COLLAPSED}>
            <OpportunityList items={opportunities} stageOf={readLabStage} selectedId={null} onSelect={noop} onClearFilters={noop} marketLabel="Amazon US" width={320} />
          </CollapsedPeek>
        </div>
      </LegacyPage>
    </div>
  );
}

function CreativeLab() {
  const planned = opportunities.find((o) => readLabStage(o.productId) === "to-plan")?.productId ?? opportunities[0].productId;
  return (
    <Group title="Creative Lab">
      <Specimen preview wide name="Home, with the product list">
        <div style={{ height: 760 }}>
          <LegacyPage subHeader={false} fill themed>
            <div className="flex h-full gap-3">
              <OpportunityList items={opportunities} stageOf={readLabStage} selectedId={opportunities[1].productId} onSelect={noop} onClearFilters={noop} marketLabel="Amazon US" width={320} />
              <StudioHome items={opportunities} stageOf={readLabStage} busyId={null} isWalmart={false} onOpen={noop} onShowStage={noop} onStageChange={noop} />
            </div>
          </LegacyPage>
        </div>
      </Specimen>
      <Specimen preview name="Product list · Collapsed" note="A thin edge stays"><CollapsedList /></Specimen>
      <Specimen preview name="Product list · Peeking" note="Comes back while the pointer is on the edge. Drag the grip to keep it open." open={{ hover: "[data-collapsed-peek]" }} className="w-[360px]"><CollapsedList /></Specimen>
      <Phase name="1. Plan" id={planned} />
      <Phase name="2. Review" id="cat-004" />
      <Phase name="2. Review · Comparing with the live image" id="cat-004" open='[aria-label^="Compare"]' />
      <Phase name="3. Go live" id="cat-006" />
      <Phase name="4. Measure · Collecting" id="cat-008" />
      <Phase name="4. Measure · Verdict" id="cat-005" />
      <Specimen preview name="More export options" surfaceOnly className="w-[260px]" open={["text=Approve", '[aria-label="More export options"]']}><Studio id="cat-004" /></Specimen>
      <Specimen preview name="Feedback on an image" surfaceOnly open='[aria-label="Feedback"]'><Studio id="cat-004" /></Specimen>
    </Group>
  );
}

export default function Catalog() {
  return (
    <>
      <Costs />
      <CreativeLab />
    </>
  );
}
