import { cn } from "@/lib/utils";

/**
 * The one sort mark for every table header in the app: a single small triangle. Idle it's faint and points up (shown
 * on header hover by the caller); sorted it fills in the primary colour and turns to point the way the column runs —
 * up for ascending, down for descending (it rotates between the two).
 */
export function SortGlyph({ active, dir, className }: { active: boolean; dir?: "asc" | "desc" | null; className?: string }) {
  const on = active && !!dir;
  return (
    <svg
      aria-hidden
      viewBox="0 0 8 8"
      className={cn(
        "h-2.5 w-2.5 shrink-0 transition-transform duration-press ease-ui",
        on ? "text-primary-text" : "text-muted-foreground/60",
        on && dir === "desc" && "rotate-180",
        className,
      )}
      fill="currentColor"
    >
      <path d="M4 1.5 7.25 6.25H.75z" />
    </svg>
  );
}

/** Header cell content for hand-rolled sortable headers: label + glyph, one look everywhere. */
export function SortLabel({
  children,
  active,
  dir,
  onClick,
  align = "left",
  className,
}: {
  children: React.ReactNode;
  active: boolean;
  dir?: "asc" | "desc" | null;
  onClick: () => void;
  align?: "left" | "right" | "center";
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group/sortl inline-flex items-center gap-1 rounded-sm transition-colors duration-press hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active && "text-primary-text",
        align === "right" && "flex-row-reverse",
        className,
      )}
    >
      <span>{children}</span>
      <SortGlyph active={active} dir={dir} className={cn(!active && "opacity-40 group-hover/sortl:opacity-100")} />
    </button>
  );
}
