import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { MorphButton } from "@/components/motion/MorphButton";

interface Props extends Omit<ComponentProps<typeof MorphButton>, "label" | "onAction"> {
  /** "Save", "Save changes", "Save card"… */
  children: ReactNode;
  /** Runs on click. May return a promise: the button shows "Saving…" until it settles, then "Saved". */
  onSave: () => unknown;
}

/** The one Save button: a single click saves. */
export const SaveButton = forwardRef<HTMLButtonElement, Props>(function SaveButton(
  { children, onSave, size = "sm", workingLabel = "Saving…", doneLabel = "Saved", doneMs = 900, ...rest },
  ref,
) {
  return <MorphButton ref={ref} size={size} label={children} workingLabel={workingLabel} doneLabel={doneLabel} doneMs={doneMs} onAction={onSave} {...rest} />;
});
