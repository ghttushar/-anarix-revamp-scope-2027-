import { toast } from "@/lib/toast";
import { UploadFlowDialog, type UploadItem, type UploadResult } from "@/components/upload/UploadFlowDialog";

/*
  Add / update COGS in bulk (Profitability dashboard), on the app's one upload dialog. Each file is audited against the
  catalog: matching rows are applied, the rest come back as conflicts with the reason, plus a report to fix and re-upload.
*/

const MOCK_CONFLICTS = [
  ["NapQueen 5 Inch Twin Mattress", "B0BRTSG12435", "$20", "SKU and ASIN don't match the product"],
  ["NapQueen 6 Inch Queen Mattress", "B0BRTSG12436", "$20", "ASIN is incorrect"],
  ["NapQueen 8 Inch King Mattress", "B0BRTSG12437", "$20", "SKU and ASIN don't match the product"],
  ["NapQueen Full Mattress Cooling", "B0BRTSG12438", "$20", "SKU and ASIN don't match the product"],
  ["NapQueen Maxima 8 Inch Hybrid", "B0BRTSG12439", "$20", "SKU and ASIN don't match the product"],
];

/** Mock audit: about one row in five conflicts (capped to the sample reasons). */
export function auditCogs(item: UploadItem): UploadResult {
  const rows = item.rows ?? 90;
  const n = Math.min(MOCK_CONFLICTS.length, Math.max(1, Math.round(rows / 5)));
  return { applied: Math.max(rows - n, 0), conflicts: { columns: ["Product", "ASIN", "COGS", "Reason"], rows: MOCK_CONFLICTS.slice(0, n) } };
}

interface BulkCogsUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BulkCogsUploadModal({ isOpen, onClose }: BulkCogsUploadModalProps) {
  return (
    <UploadFlowDialog
      open={isOpen}
      onOpenChange={(o) => !o && onClose()}
      title="Add / update bulk COGS"
      titleTip={'COGS upload here is bulk only. For one product, use "COGS" in the product table.'}
      description="Fill in the template, then upload it — every row is checked against your catalog before it's applied."
      downloadsLabel="Template"
      downloads={[{ label: "Download template", onClick: () => toast.success("COGS template download started") }]}
      accept=".csv,.xlsx,.xls"
      maxSizeMB={5}
      hint="CSV or XLSX, up to 5 MB"
      notice="Stay on this page while a file is processing, or the upload is lost."
      doneNote="COGS updated in Profitability and Catalog"
      rowNoun="COGS row"
      process={auditCogs}
    />
  );
}
