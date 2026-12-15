import { useState } from "react";
import { AnxUploadCogs } from "@/components/icons";
import { BarIconButton } from "@/components/bars";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UploadFlowDialog, type UploadItem, type UploadResult } from "@/components/upload/UploadFlowDialog";
import { toast } from "@/lib/toast";
import { cogsSkus } from "@/data/mockCogs";
import { useCogs } from "./CogsStore";

/*
  The COGS page bar's two actions:
  - Upload: two files (cost periods, batches) on the app's one upload dialog. A row with the same SKU + start date
    (periods) or SKU + reference (batches) updates that row. Uploads can partly succeed: failed rows come back with
    their row number (the header is row 1), SKU and reason.
  */

type Kind = "periods" | "batches";

const KIND: Record<Kind, { title: string; template: string; columns: string; noun: string }> = {
  periods: {
    title: "Upload cost periods",
    template: "cogs-periods-template.csv",
    columns: "sku, effective_from, product_cost, freight, duties_tariffs, prep_packaging, other_cost, other_cost_label",
    noun: "cost period",
  },
  batches: {
    title: "Upload batches",
    template: "cogs-batches-template.csv",
    columns: "sku, reference, received_date, quantity, product_cost, freight, duties_tariffs, prep_packaging, other_cost, other_cost_label",
    noun: "batch",
  },
};

const FAILS: Record<Kind, string[][]> = {
  periods: [
    ["4", "HOME-RUG-019", "sku is not listed for the seller in this marketplace"],
    ["9", "TECH-MOUSE-006", "product_cost must be 0 or more"],
    ["15", "AUDIO-EARBUD-001", "effective_from is not a date (use YYYY-MM-DD)"],
  ],
  batches: [
    ["3", "OUTDOOR-BOTTLE-005", "quantity must be a whole number, 1 or more"],
    ["7", "KITCHEN-PAN-044", "sku is not listed for the seller in this marketplace"],
    ["12", "SMARTHOME-HUB-002", "reference is longer than 100 characters"],
  ],
};

function downloadTemplate(kind: Kind) {
  const blob = new Blob([KIND[kind].columns.replace(/, /g, ",") + "\n"], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = KIND[kind].template;
  a.click();
  URL.revokeObjectURL(a.href);
  toast.success("Template downloaded", { description: KIND[kind].template });
}

export function CogsUploadButton() {
  const { touch } = useCogs();
  const [kind, setKind] = useState<Kind | null>(null);
  const k = kind ?? "periods";
  const process = (item: UploadItem): UploadResult => {
    const rows = item.rows ?? 40;
    const failed = FAILS[k].slice(0, Math.min(3, Math.max(1, Math.round(rows / 15))));
    // The saved rows land: the SKUs in the file start recalculating.
    touch(cogsSkus.slice(0, 4).map((s) => s.sku));
    return { applied: Math.max(rows - failed.length, 0), conflicts: { columns: ["Row", "SKU", "Reason"], rows: failed } };
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <BarIconButton icon={AnxUploadCogs} label="Upload costs" hint="Cost periods or batches, as CSV" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[230px]">
          <DropdownMenuLabel className="text-2xs font-medium text-muted-foreground">Upload a CSV of</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => setKind("periods")}>
            <div><div className="text-xs font-medium">Cost periods</div><div className="text-2xs text-muted-foreground">A cost per SKU from a date</div></div>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setKind("batches")}>
            <div><div className="text-xs font-medium">Batches (FIFO)</div><div className="text-2xs text-muted-foreground">Each shipment and what it cost</div></div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <UploadFlowDialog
        key={k}
        open={kind !== null}
        onOpenChange={(o) => !o && setKind(null)}
        title={KIND[k].title}
        titleTip={`Columns: ${KIND[k].columns}. Empty cells mean 0 or blank.`}
        description={k === "periods" ? "One row per SKU and start date. A row matching an existing SKU and date updates it." : "One row per shipment. A row matching an existing SKU and reference updates it."}
        downloadsLabel="Template"
        downloads={[{ label: "Download blank template", onClick: () => downloadTemplate(k) }]}
        accept=".csv"
        maxSizeMB={5}
        hint="CSV with a header row, up to 5 MB"
        notice="Costs recalculate in the background after the upload. A big file can take a few minutes; profit updates once it finishes."
        doneNote="Saved. Costs are recalculating"
        rowNoun={KIND[k].noun}
        process={process}
      />
    </>
  );
}
