import { usePersistentState } from "@/hooks/usePersistentState";
import { applyOrder } from "@/components/tables/columnOrder";

/**
 * A table's Columns menu: which columns show and in what order, kept per view. Spread `toolbar` on DataTableToolbar and
 * give `visible` (ids, in order) to the table.
 */
export function useTableColumns(key: string, defs: { id: string; label: string }[]) {
  const [saved, setSaved] = usePersistentState<{ order: string[]; hidden: string[] }>(`${key}:columns`, { order: [], hidden: [] });
  const columns = applyOrder(defs, saved.order).map((c) => ({ id: c.id, label: c.label, visible: !saved.hidden.includes(c.id) }));
  const setHidden = (hidden: string[]) => setSaved((s) => ({ ...s, hidden }));
  return {
    visible: columns.filter((c) => c.visible).map((c) => c.id),
    toolbar: {
      columns,
      onColumnToggle: (id: string) => setHidden(saved.hidden.includes(id) ? saved.hidden.filter((x) => x !== id) : [...saved.hidden, id]),
      onSelectAllColumns: () => setHidden([]),
      onClearAllColumns: () => setHidden(defs.map((d) => d.id)),
      onReorderColumns: (order: string[]) => setSaved((s) => ({ ...s, order })),
    },
  };
}
