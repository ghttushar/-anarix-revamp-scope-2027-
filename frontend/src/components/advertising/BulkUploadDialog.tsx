import { toast } from "@/lib/toast";
import { UploadFlowDialog, type UploadItem } from "@/components/upload/UploadFlowDialog";

/*
  Bulk edit file upload (Campaign Manager): download the table, edit it offline, drop the CSVs back. Built on the app's
  one upload dialog (components/upload/UploadFlowDialog). Demo rows show the checking / failed / ready states on open.
*/

const DEMO_SEED: UploadItem[] = [
  { id: "demo-progress", name: "bid_adjustments_oct.csv", size: 84_200, status: "validating", errors: [] },
  {
    id: "demo-failed",
    name: "sku_mapping_update.csv",
    size: 132_500,
    status: "failed",
    errors: [
      "Row 14: Missing required column 'campaignId'",
      "Row 88: Budget value '—' is not numeric",
      "Row 145: Bid exceeds the account cap",
      "Row 203: Duplicate SKU 'B08P4X2Z1'",
    ],
  },
  { id: "demo-success", name: "campaign_budgets_q3.csv", size: 61_000, status: "ready", errors: [], rows: 1204 },
];

interface BulkUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Download every row / only the filtered rows (as CSV) to edit offline. */
  onDownloadAll?: () => void;
  onDownloadFiltered?: () => void;
}

export function BulkUploadDialog({ open, onOpenChange, onDownloadAll, onDownloadFiltered }: BulkUploadDialogProps) {
  return (
    <UploadFlowDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Bulk edit file upload"
      description="Download, edit, then re-upload — every file is checked before it's applied."
      downloads={[
        { label: "Download all", onClick: () => (onDownloadAll ? onDownloadAll() : toast.success("Downloading all rows as CSV…")) },
        { label: "Download with filters", onClick: () => (onDownloadFiltered ? onDownloadFiltered() : toast.success("Downloading filtered rows as CSV…")) },
      ]}
      accept=".csv,text/csv"
      maxSizeMB={10}
      maxRows={25000}
      hint="CSV only, up to 10 MB and 25,000 rows"
      notice={
        <>
          <span className="font-medium text-foreground">Bulk edits over 100 rows are processed separately.</span> They won't update instantly; you'll get an
          email once the update is complete.
        </>
      }
      doneNote="Added to bulk edits, we'll email you when it's applied"
      seed={DEMO_SEED}
    />
  );
}
