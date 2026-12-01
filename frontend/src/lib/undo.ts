import { toast } from "@/lib/toast";
import { toastMs } from "@/lib/motion";

/**
 * Make it safe to try (§23): remove now, offer Undo in a toast, restore exactly on Undo.
 * Only for actions that can genuinely be reversed — irreversible ones need a confirm instead.
 *
 *   removeWithUndo({ label: "Keyword archived", detail: "running shoes", remove: () => …, restore: () => … })
 */
export function removeWithUndo({
  label,
  detail,
  remove,
  restore,
  restoredLabel,
}: {
  /** e.g. "Criteria removed" / "3 campaigns removed". */
  label: string;
  /** What it was (the name), shown under the label. */
  detail?: string;
  remove: () => void;
  restore: () => void;
  /** Confirmation after Undo, e.g. "Criteria restored". */
  restoredLabel?: string;
}) {
  remove();
  const text = `${label} ${detail ?? ""}`;
  toast(label, {
    description: detail,
    duration: toastMs(text, true),
    action: {
      label: "Undo",
      onClick: () => {
        restore();
        toast.success(restoredLabel ?? label.replace(/\b(removed|deleted|archived|dismissed|cleared|disconnected)\b/i, "restored"), { description: detail, duration: toastMs(restoredLabel ?? label) });
      },
    },
  });
}

/** Put an item back at the index it was removed from. */
export function insertAt<T>(list: T[], index: number, item: T) {
  const next = list.slice();
  next.splice(Math.min(Math.max(index, 0), next.length), 0, item);
  return next;
}
