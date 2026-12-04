import { toast } from "@/lib/toast";
import { UploadFlowDialog } from "@/components/upload/UploadFlowDialog";
import { auditCogs } from "@/components/profitability/BulkCogsUploadModal";

interface UploadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload?: (files: File[]) => void;
  accept?: string;
  title?: string;
}

/** The table toolbar's Upload, on the app's one upload dialog. A COGS upload is audited like the dashboard's. */
export function UploadDialog({ isOpen, onClose, onUpload, accept = ".csv,.xlsx,.xls", title = "Upload Files" }: UploadDialogProps) {
  const cogs = /cogs/i.test(title);
  return (
    <UploadFlowDialog
      open={isOpen}
      onOpenChange={(o) => !o && onClose()}
      title={title}
      downloadsLabel="Template"
      downloads={[{ label: "Download template", onClick: () => toast.success("Template download started") }]}
      accept={accept}
      maxSizeMB={5}
      hint={`${accept.split(",").filter((a) => a.startsWith(".")).map((a) => a.slice(1).toUpperCase()).join(", ")}, up to 5 MB`}
      doneNote={cogs ? "COGS updated in Profitability and Catalog" : "Uploaded and applied"}
      rowNoun={cogs ? "COGS row" : "row"}
      process={cogs ? auditCogs : undefined}
      onUploaded={onUpload}
    />
  );
}
