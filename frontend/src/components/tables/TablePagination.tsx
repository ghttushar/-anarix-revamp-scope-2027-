import { Button } from "@/components/ui/button";
import { BarChip } from "@/components/bars";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface TablePaginationProps {
  /** 1-based. */
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  className?: string;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

/** At most three page buttons: the current page with a neighbour each side (1 2 3 at the start, the last three at the end). */
function pageList(page: number, total: number): (number | "gap")[] {
  const start = Math.max(1, Math.min(page - 1, total - 2));
  return Array.from({ length: Math.min(3, total) }, (_, i) => start + i);
}

/**
 * The one table footer, app-wide. Left: ‹ page numbers › and "1 of 10". Right: rows per page.
 * Sits inside the table's frame, right under the rows, with the page level metric bar's height, padding and outlined controls.
 */
export function TablePagination({ page, pageSize, totalItems, onPageChange, onPageSizeChange, className }: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);

  return (
    <div data-table-footer className={cn("flex min-h-12 items-center justify-between gap-2 border-t border-border bg-card px-2 py-2 text-xs text-muted-foreground", className)}>
      <nav className="flex items-center gap-2" aria-label="Pages">
        <div data-bar-seg>
        <Button variant="ghost" size="icon" className="w-8 shrink-0" disabled={current <= 1} onClick={() => onPageChange(current - 1)} aria-label="Previous page" title="Previous page">
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        {pageList(current, totalPages).map((n, i) =>
          n === "gap" ? (
            <span key={`gap-${i}`} aria-hidden className="w-5 text-center text-faint">…</span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onPageChange(n)}
              aria-current={n === current ? "page" : undefined}
              aria-label={`Page ${n}`}
              className={cn(
                "min-w-8 px-2 tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                n === current ? "!bg-selected font-medium text-primary-text" : "hover:bg-hover hover:text-foreground",
              )}
            >
              {n}
            </button>
          ),
        )}
        <Button variant="ghost" size="icon" className="w-8 shrink-0" disabled={current >= totalPages} onClick={() => onPageChange(current + 1)} aria-label="Next page" title="Next page">
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        </div>
        <span className="tabular-nums">
          <span className="font-medium text-foreground">{current}</span> of {totalPages}
        </span>
      </nav>

      <BarChip
        label="Rows per page"
        align="end"
        value={String(pageSize)}
        options={PAGE_SIZE_OPTIONS.map((size) => ({ value: String(size), label: String(size) }))}
        onChange={(value) => {
          onPageSizeChange(Number(value));
          onPageChange(1);
        }}
      />
    </div>
  );
}
