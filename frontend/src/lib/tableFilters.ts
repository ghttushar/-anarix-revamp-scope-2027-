/** A filter rule from the table toolbar's Filter editor: "Status is Live", "ROAS is greater than 3". */
export interface FilterRule {
  id: string;
  field: string;
  operator: string;
  value: string;
}

/** How to read each filter field (its label in the editor) off a row. */
export type FilterGetters<T> = Record<string, (row: T) => unknown>;

/** Letters and digits only, lowercased: "Out of Budget", "out_of_budget" and "outOfBudget" all match. */
const norm = (v: unknown) => String(v ?? "").toLowerCase().replace(/[^a-z0-9.]/g, "");
/** A number from "$1,234.50", "12%" or 3.4; NaN when there isn't one. */
const num = (v: unknown) => (typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^0-9.-]/g, "")));

function matches(raw: unknown, operator: string, value: string): boolean {
  const a = norm(raw);
  const b = norm(value);
  switch (operator) {
    case "is": return a === b || (!Number.isNaN(num(raw)) && num(raw) === num(value));
    case "is not": return !(a === b || (!Number.isNaN(num(raw)) && num(raw) === num(value)));
    case "contains": return a.includes(b);
    case "starts with": return a.startsWith(b);
  }
  const x = num(raw);
  const y = num(value);
  if (Number.isNaN(x) || Number.isNaN(y)) return false;
  switch (operator) {
    case "is less than": return x < y;
    case "is greater than": return x > y;
    case "is less than or equal to": return x <= y;
    case "is greater than or equal to": return x >= y;
    default: return true;
  }
}

/** Whether a row passes every rule (rules are ANDed). A rule on a field the table can't read is ignored. */
export function matchesFilters<T>(row: T, rules: FilterRule[], getters: FilterGetters<T>): boolean {
  return rules.every((r) => {
    const get = getters[r.field];
    return !get || !r.value.trim() || matches(get(row), r.operator, r.value);
  });
}
