import { createContext, useContext } from "react";

/**
 * Set only inside a <Specimen> on the design system page. The ui wrappers (popover, dropdown-menu, dialog,
 * alert-dialog, tooltip, hover-card, floating panel) read it to draw their surface in place, on the page, and to keep
 * it open. Everywhere else it is null and they behave exactly as before.
 */
export interface SpecimenValue {
  /** Where opened surfaces are drawn (under the thing that opened them) instead of <body>. */
  host: HTMLElement;
  /** Tooltips and hover cards show open without a pointer. */
  tips?: boolean;
}

export const SpecimenContext = createContext<SpecimenValue | null>(null);
export const useSpecimen = () => useContext(SpecimenContext);

/** On while a sample puts the pointer on something (see the `tip` step): the tooltip that opens then stays open. */
export const pointing = { now: 0 };

const prevent = (e: Event) => e.preventDefault();

/** Props for a Radix popover / menu / dialog content that must stay open and never take the focus. */
export const STAY_OPEN = {
  onOpenAutoFocus: prevent,
  onCloseAutoFocus: prevent,
  onInteractOutside: prevent,
  onPointerDownOutside: prevent,
  onFocusOutside: prevent,
  onEscapeKeyDown: prevent,
} as const;
