import { useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BarAppliedSlot } from "./appliedSlot";

/** Puts its children on the page bar's second line (the applied row slot). Outside a page bar it renders in place. */
export function BarApplied({ children }: { children: ReactNode }) {
  const el = useContext(BarAppliedSlot);
  return el ? createPortal(children, el) : <>{children}</>;
}
