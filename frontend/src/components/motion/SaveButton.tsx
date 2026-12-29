import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { MorphButton } from "@/components/motion/MorphButton";
import { DONE_MS } from "@/lib/motion";

interface Props extends Omit<ComponentProps<typeof MorphButton>, "label" | "onAction"> {
  /** "Save", "Save changes", "Save card"… */
  children: ReactNode;
  /** Runs on click. May return a promise: the button shows "Saving…" until it settles, then "Saved". Return false when nothing was saved (a field needs fixing): "Saved" never shows. */
  onSave: () => unknown;
}

/** The one Save button: a single click saves. */
export const SaveButton = forwardRef<HTMLButtonElement, Props>(function SaveButton(
  { children, onSave, size = "sm", workingLabel = "Saving…", doneLabel = "Saved", doneMs = DONE_MS, ...rest },
  ref,
) {
  return <MorphButton ref={ref} size={size} label={children} workingLabel={workingLabel} doneLabel={doneLabel} doneMs={doneMs} onAction={onSave} {...rest} />;
});
