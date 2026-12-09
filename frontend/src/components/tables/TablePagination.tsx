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

/** Page buttons to show: first, last, and the current page with a neighbour each side; gaps become "…". */
function pageList(page: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const keep = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => keep.add(n));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((n) => keep.add(n));
  const nums = [...keep].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

/**
 * The one table footer, app-wide. Left: ‹ page numbers › and "1 of 10". Right: rows per page.
 * Sits inside the table's frame, right under the rows.
 */
export function TablePagination({ page, pageSize, totalItems, onPageChange, onPageSizeChange, className }: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);

  return (
    <div data-table-footer className={cn("flex items-center justify-between gap-4 border-t border-border px-3 py-2 text-xs text-muted-foreground", className)}>
      <nav className="flex items-center gap-1" aria-label="Pages">
        <Button variant="ghost" size="icon" className="h-7 w-7" disabled={current <= 1} onClick={() => onPageChange(current - 1)} aria-label="Previous page" title="Previous page">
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
                "h-7 min-w-7 rounded-md px-1.5 tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                n === current ? "bg-selected font-medium text-foreground" : "hover:bg-hover hover:text-foreground",
              )}
            >
              {n}
            </button>
          ),
        )}
        <Button variant="ghost" size="icon" className="h-7 w-7" disabled={current >= totalPages} onClick={() => onPageChange(current + 1)} aria-label="Next page" title="Next page">
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <span className="ml-2 tabular-nums">
          <span className="font-medium text-foreground">{current}</span> of {totalPages}
        </span>
      </nav>

      <div className="flex items-center gap-2">
        <span>Rows per page</span>
        <Select
          value={String(pageSize)}
          onValueChange={(value) => {
            onPageSizeChange(Number(value));
            onPageChange(1);
          }}
        >
          <SelectTrigger className="h-7 w-[64px] text-xs" aria-label="Rows per page">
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
      </div>
    </div>
  );
}
