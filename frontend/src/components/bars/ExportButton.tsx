import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Check as CheckIcon, Loader2 } from "lucide-react";
import { AnxExport as Download } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { BarIconButton } from "./BarIconButton";

export type ExportScope = "filtered" | "all";

export interface ExportButtonProps {
  /** Runs the export (may return a promise); the button shows done ✓ only after it finishes. "filtered" = what the
   *  list shows now; "all" = every row, filters ignored. */
  onExport: (scope: ExportScope) => void | Promise<void>;
  /** Offer "With filters / Without filters" (default). Off: a click exports straight away (nothing to filter). */
  scopes?: boolean;
  /** How many filters narrow the list (the "With filters" line says so). */
  filterCount?: number;
  /** The tooltip / accessible name (default "Export CSV"). */
  label?: string;
  /** The visible name next to the icon (default "Export"). */
  name?: string;
  disabled?: boolean;
  /** Mark it as a write action (hidden on mobile with the other write actions). */
  writeAction?: boolean;
  align?: "start" | "end";
  className?: string;
  /** Extra classes for the menu, e.g. a z-index above a custom overlay. */
  contentClassName?: string;
}

/**
 * The app's one Export control: the table toolbar's, every dialog's and list's. Export → Exporting ↻ → Exported ✓.
 * It never downloads on its own: hovering or clicking opens "With filters / Without filters", and only picking one
 * runs the export (with `scopes={false}`, a click runs it).
 */
export const ExportButton = forwardRef<HTMLButtonElement, ExportButtonProps>(function ExportButton(
  { onExport, scopes = true, filterCount = 0, label = "Export CSV", name = "Export", disabled, writeAction, align = "end", className, contentClassName },
  ref,
) {
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  useImperativeHandle(ref, () => btnRef.current as HTMLButtonElement);
  const hoverRef = useRef<number | null>(null);
  const doneRef = useRef<number | null>(null);
  const holdMenu = (o: boolean) => {
    if (hoverRef.current) window.clearTimeout(hoverRef.current);
    hoverRef.current = window.setTimeout(() => setOpen(o), o ? 80 : 200);
  };
  useEffect(() => () => {
    if (hoverRef.current) window.clearTimeout(hoverRef.current);
    if (doneRef.current) window.clearTimeout(doneRef.current);
  }, []);

  // The export is the real work: done ✓ only once it has actually run (no fake wait).
  const run = async (scope: ExportScope) => {
    if (phase !== "idle" || disabled) return;
    setOpen(false);
    setPhase("working");
    try {
      btnRef.current?.focus(); // table exports find their table from the focused export button
      await onExport(scope);
      setPhase("done");
      doneRef.current = window.setTimeout(() => setPhase("idle"), 1400);
    } catch {
      setPhase("idle");
    }
  };

  const button = (
    <BarIconButton
      ref={btnRef}
      data-write-action={writeAction || undefined}
      icon={phase === "working" ? Loader2 : phase === "done" ? CheckIcon : Download}
      label={label}
      name={name}
      className={cn(phase === "working" && "[&_svg]:animate-spin", phase === "done" && "text-success hover:text-success", className)}
      disabled={disabled || phase !== "idle"}
      {...(scopes
        ? {
            onMouseEnter: () => holdMenu(true),
            onMouseLeave: () => holdMenu(false),
            // a click only opens the menu (never toggles it shut under a hovering pointer, never downloads)
            onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); setOpen(true); },
          }
        : { onClick: () => void run("filtered") })}
    />
  );
  if (!scopes) return button;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        className={cn("w-56 p-1", contentClassName)}
        onMouseEnter={() => holdMenu(true)}
        onMouseLeave={() => holdMenu(false)}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <DropdownMenuItem className="flex-col items-start gap-0 py-1.5" onSelect={() => void run("filtered")}>
          <span className="text-sm text-foreground">With filters</span>
          <span className="text-2xs text-muted-foreground">
            {filterCount > 0 ? `What the table shows · ${filterCount} ${filterCount === 1 ? "filter" : "filters"}` : "What the table shows now"}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem className="flex-col items-start gap-0 py-1.5" onSelect={() => void run("all")}>
          <span className="text-sm text-foreground">Without filters</span>
          <span className="text-2xs text-muted-foreground">Every row, filters ignored</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
