import { createContext } from "react";

/** The page bar's second line. Multi-select searches inside the bar render their picks there, as the same applied
 *  row the table toolbar uses for filters. Null outside a page bar (the picker then keeps only its count). */
export const BarAppliedSlot = createContext<HTMLElement | null>(null);
