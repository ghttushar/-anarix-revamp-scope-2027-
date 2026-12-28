import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
function pageList(page: number, total: number): number[] {
  const start = Math.max(1, Math.min(page - 1, total - 2));
  return Array.from({ length: Math.min(3, total) }, (_, i) => start + i);
}

/**
 * The one table footer, app-wide. Left: ‹ page numbers › and "1 of 13". Right: "1-50 of 603" and rows per page.
 * Sits inside the table's frame, right under the rows. Plain on purpose: no outlines, only the current page and the
 * rows-per-page box carry the secondary tint.
 */
export function TablePagination({ page, pageSize, totalItems, onPageChange, onPageSizeChange, className }: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const first = totalItems ? (current - 1) * pageSize + 1 : 0;
  const last = Math.min(current * pageSize, totalItems);

  return (
    <div data-table-footer className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border bg-card px-3 py-2 text-xs text-muted-foreground", className)}>
      <nav className="flex items-center gap-1" aria-label="Pages">
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" disabled={current <= 1} onClick={() => onPageChange(current - 1)} aria-label="Previous page" title="Previous page">
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        {pageList(current, totalPages).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onPageChange(n)}
            aria-current={n === current ? "page" : undefined}
            aria-label={`Page ${n}`}
            className={cn(
              "h-7 min-w-7 rounded-md px-1.5 tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              n === current ? "bg-selected font-semibold text-primary-text" : "hover:bg-hover hover:text-foreground",
            )}
          >
            {n}
          </button>
        ))}
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" disabled={current >= totalPages} onClick={() => onPageChange(current + 1)} aria-label="Next page" title="Next page">
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <span className="ml-2 whitespace-nowrap tabular-nums">{current} of {totalPages.toLocaleString()}</span>
      </nav>

      <div className="flex items-center gap-3 whitespace-nowrap">
        <span className="tabular-nums">{first.toLocaleString()}-{last.toLocaleString()} of {totalItems.toLocaleString()}</span>
        <span className="flex items-center gap-2">
          <span>Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              onPageSizeChange(Number(value));
              onPageChange(1);
            }}
          >
            <SelectTrigger className="h-7 w-auto gap-1 border-0 bg-selected px-2 py-0 text-xs tabular-nums [&_svg]:h-3.5 [&_svg]:w-3.5 [&_svg]:opacity-100" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)} className="text-xs">
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </span>
      </div>
    </div>
  );
}
