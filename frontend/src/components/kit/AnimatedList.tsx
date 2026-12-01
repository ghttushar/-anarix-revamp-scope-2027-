import { motion } from "framer-motion";
import type { MouseEvent } from "react";
import { TableRow } from "@/components/ui/table";
import { EASE } from "@/lib/motion";

/**
 * Rows that leave gracefully (§22): wrap the rows in <AnimatePresence initial={false}> and render MotionTableRow with
 * {...rowMotion}. A removed row fades out first; once it's gone the remaining rows glide up into place (layout).
 */
export const MotionTableRow = motion.create(TableRow);

export const rowMotion = {
  layout: "position" as const,
  initial: false as const,
  exit: { opacity: 0, transition: { duration: 0.18, ease: EASE } },
  transition: { layout: { duration: 0.24, ease: EASE } },
};

/** Same for any list item (cards, chips). */
export const itemMotion = {
  layout: true as const,
  initial: { opacity: 0, scale: 0.98 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.18, ease: EASE } },
  transition: { duration: 0.24, ease: EASE },
};

const INTERACTIVE = "button,a,input,select,textarea,label,[role=button],[role=combobox],[role=checkbox],[role=switch],[role=menuitem],[data-row-ignore]";

/**
 * Make a whole row toggle its checkbox (§9) without stealing clicks from the controls inside it.
 *   <TableRow onClick={rowToggle(() => toggle(id))} className="cursor-pointer">
 */
export function rowToggle(toggle: () => void) {
  return (e: MouseEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest(INTERACTIVE) || window.getSelection()?.toString()) return;
    toggle();
  };
}
