import { useMemo, useState } from "react";
import type { PickerItem } from "@/components/bars";
import type { ToolbarPicker } from "@/components/advertising/DataTableToolbar";

/**
 * Wires a table to the toolbar's multi-select search. Give it the table's rows and how to show one row in the
 * search menu; it returns the toolbar's `picker` prop and `apply(rows)`, which keeps only the ticked rows
 * (nothing ticked = every row).
 *
 *   const picks = useSearchPicks(rows, (r) => ({ id: r.id, name: r.name, meta: [{ label: "SKU", value: r.sku }] }), "products");
 *   <DataTableToolbar picker={picks.picker} … />
 *   const visible = picks.apply(rows);
 */
export function useSearchPicks<T>(rows: T[], toItem: (row: T) => PickerItem, noun = "rows") {
  const [selected, setSelected] = useState<string[]>([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => rows.map(toItem), [rows]);
  const picker: ToolbarPicker = { items, selected, onChange: setSelected, noun };
  const apply = (list: T[]) => {
    if (selected.length === 0) return list;
    const keep = new Set(selected);
    return list.filter((r) => keep.has(toItem(r).id));
  };
  return { picker, selected, setSelected, apply };
}
