import { Group, Specimen } from "@/components/design-system/Specimen";
import { noop } from "@/components/design-system/samples";
import { BulkUploadButton } from "@/components/bars";
import { BulkUploadDialog } from "@/components/advertising/BulkUploadDialog";
import { auditCogs, BulkCogsUploadModal } from "@/components/profitability/BulkCogsUploadModal";
import { UploadFlowDialog, type UploadFlowDialogProps, type UploadItem } from "@/components/upload/UploadFlowDialog";

/* Bulk upload, moment by moment: the dialog as it opens, then one file's whole way through it. */

const file = (over: Partial<UploadItem>): UploadItem => ({ id: "f1", name: "cogs_december.csv", size: 61_000, status: "ready", errors: [], rows: 90, ...over });
const ERRORS = [
  "Row 14: Missing required column 'sku'", "Row 33: COGS value '—' is not a number", "Row 51: COGS is higher than the price", "Row 78: Duplicate SKU 'AUDIO-EARBUD-001'",
];

const COGS: Omit<UploadFlowDialogProps, "open" | "onOpenChange"> = {
  title: "Add / update bulk COGS",
  titleTip: 'COGS upload here is bulk only. For one product, use "COGS" in the product table.',
  description: "Fill in the template, then upload it — every row is checked against your catalog before it's applied.",
  downloadsLabel: "Template",
  downloads: [{ label: "Download template", onClick: noop }],
  accept: ".csv,.xlsx,.xls",
  maxSizeMB: 5,
  hint: "CSV or XLSX, up to 5 MB",
  doneNote: "COGS updated in Profitability and Catalog",
  rowNoun: "COGS row",
};

function Stage({ name, note, open, ...props }: { name: string; note?: string; open?: string[]; seed: UploadItem[]; seedRun?: UploadFlowDialogProps["seedRun"] }) {
  return (
    <Specimen name={name} note={note} className="w-[672px]" open={open}>
      <UploadFlowDialog open onOpenChange={noop} {...COGS} {...props} />
    </Specimen>
  );
}

export default function Uploads() {
  return (
    <>
      <Group title="Where it starts">
        <Specimen name="Bulk upload tool" note="In a table's edit mode"><BulkUploadButton /></Specimen>
      </Group>
      <Group title="The dialog as it opens">
        <Specimen name="Bulk edit" note="Campaigns, ad groups, ads and targets. Each file shows its own state: checking, failed, ready." className="w-[672px]"><BulkUploadDialog open onOpenChange={noop} /></Specimen>
        <Specimen name="Bulk COGS" className="w-[672px]"><BulkCogsUploadModal isOpen onClose={noop} /></Specimen>
      </Group>
      <Group title="Every stage of a file">
        <Stage name="1. Checking" note="As soon as a file is dropped" seed={[file({ status: "validating", rows: undefined })]} />
        <Stage name="2. Failed the check" note="Shows the first three issues" seed={[file({ status: "failed", errors: ERRORS, rows: 90 })]} />
        <Stage name="2. Failed the check · All issues" open={["text=Show all"]} seed={[file({ status: "failed", errors: ERRORS, rows: 90 })]} />
        <Stage name="3. Ready" seed={[file({})]} />
        <Stage name="4. Uploading" seed={[file({ status: "uploading" }), file({ id: "f2", name: "cogs_backfill.xlsx", status: "uploading" })]} seedRun={{ phase: "uploading", percent: 42 }} />
        <Stage name="5. Processing" seed={[file({ status: "processing" })]} seedRun={{ phase: "processing", percent: 100 }} />
        <Stage name="6. Done" note="Every row applied" seed={[file({ status: "applied", result: { applied: 90 } })]} seedRun={{ phase: "done", percent: 100 }} />
        <Stage name="6. Done, with conflicts" seed={[file({ status: "conflicts", result: auditCogs(file({})) })]} seedRun={{ phase: "done", percent: 100 }} />
        <Stage name="6. Done, with conflicts · All rows" open={["text=Show all"]} seed={[file({ status: "conflicts", result: auditCogs(file({})) })]} seedRun={{ phase: "done", percent: 100 }} />
      </Group>
    </>
  );
}
