import { useState } from "react";
import { AnxUpload } from "@/components/icons";
import { BulkUploadDialog } from "@/components/advertising/BulkUploadDialog";
import { BarIconButton } from "./BarIconButton";

/**
 * Edit mode's "Bulk upload" action (Campaign Manager's campaigns, ad groups, ads, targets…): the one trigger, opening
 * the app's bulk-edit upload dialog (on UploadFlowDialog).
 */
export function BulkUploadButton({ onDownloadAll, onDownloadFiltered }: {
  /** Download every row / only the filtered rows (as CSV) to edit offline, offered in the dialog. */
  onDownloadAll?: () => void;
  onDownloadFiltered?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <BarIconButton
        data-write-action
        icon={AnxUpload}
        name="Bulk upload"
        label="Bulk edit upload"
        hint="Download, edit offline, upload CSVs"
        onClick={() => setOpen(true)}
      />
      <BulkUploadDialog open={open} onOpenChange={setOpen} onDownloadAll={onDownloadAll} onDownloadFiltered={onDownloadFiltered} />
    </>
  );
}
