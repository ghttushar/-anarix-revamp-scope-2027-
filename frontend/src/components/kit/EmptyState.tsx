import type { ReactNode } from "react";
import { FilterX, Inbox, SearchX, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type EmptyKind = "empty" | "no-results" | "filtered" | "error";

interface EmptyStateProps {
  /** Why it's empty: nothing yet · the search matched nothing · filters hide everything · it failed to load. */
  kind?: EmptyKind;
  /** e.g. "No campaigns yet" / `No matches for "vegan"`. Defaults per kind. */
  title?: string;
  /** The next step, in one line. */
  tip?: string;
  /** The search text, so the default title can name it. */
  query?: string;
  /** What the user can do now (a button). */
  action?: { label: string; onClick: () => void; icon?: ReactNode };
  /** A quieter second option. */
  secondary?: { label: string; onClick: () => void };
  icon?: ReactNode;
  compact?: boolean;
  className?: string;
}

const DEFAULTS: Record<EmptyKind, { title: string; tip: string; icon: ReactNode }> = {
  empty: { title: "Nothing here yet", tip: "When there is, it'll show up here.", icon: <Inbox className="h-5 w-5" /> },
  "no-results": { title: "No matches", tip: "Try a shorter search, or check the spelling.", icon: <SearchX className="h-5 w-5" /> },
  filtered: { title: "Nothing matches these filters", tip: "Loosen a filter or clear them to see everything.", icon: <FilterX className="h-5 w-5" /> },
  error: { title: "This didn't load", tip: "Check your connection and try again.", icon: <TriangleAlert className="h-5 w-5" /> },
};

/**
 * Empty states teach (§25): say why it's empty, give context, and offer the next step. Distinguishes a genuinely
 * empty list, a search with no matches, filters that hide everything, and a load error. Don't show it while loading.
 */
export function EmptyState({ kind = "empty", title, tip, query, action, secondary, icon, compact, className }: EmptyStateProps) {
  const d = DEFAULTS[kind];
  const heading = title ?? (kind === "no-results" && query ? `No matches for “${query}”` : d.title);
  return (
    <div className={cn("flex flex-col items-center justify-center gap-1.5 text-center", compact ? "px-4 py-8" : "px-6 py-14", className)} role={kind === "error" ? "alert" : "status"} data-empty-state={kind}>
      <span className={cn("mb-1 flex h-10 w-10 items-center justify-center rounded-xl", kind === "error" ? "bg-destructive/10 text-destructive" : "bg-tint text-primary-text")}>{icon ?? d.icon}</span>
      <p className="text-sm font-semibold text-foreground">{heading}</p>
      <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">{tip ?? d.tip}</p>
      {(action || secondary) && (
        <div className="mt-2 flex items-center gap-2">
          {secondary && (
            <Button variant="ghost" size="xs" onClick={secondary.onClick}>
              {secondary.label}
            </Button>
          )}
          {action && (
            <Button variant={kind === "empty" ? "default" : "outline"} size="xs" className="gap-1.5" onClick={action.onClick}>
              {action.icon}
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** The same, as a full-width table row. */
export function TableEmpty({ colSpan, ...props }: EmptyStateProps & { colSpan: number }) {
  return (
    <TableRow className="hover:bg-transparent" data-empty-row>
      <TableCell colSpan={colSpan} className="p-0">
        <EmptyState compact {...props} />
      </TableCell>
    </TableRow>
  );
}
