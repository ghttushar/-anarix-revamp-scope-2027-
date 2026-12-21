import { useMemo, useState } from "react";
import { Download, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TablePagination } from "@/components/tables/TablePagination";
import { BarChip, BarSearch } from "@/components/bars";
import { StatusDot } from "@/components/kit/StatusDot";
import { TableEmpty } from "@/components/kit/EmptyState";
import { INVOICE_STATUS, downloadInvoice } from "@/components/billing/InvoiceView";
import { fmtDate, useBilling } from "@/contexts/BillingContext";
import { money } from "@/data/billingPlans";
import type { BillingActions } from "@/components/billing/BillingOverview";

/** Invoices: every charge, newest first. View opens it in the app; a failed one has Pay now right on its row. */
const STATUS = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Payment failed" },
  { value: "refunded", label: "Refunded" },
];

export function BillingInvoices({ a }: { a: BillingActions }) {
  const { invoices } = useBilling();
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const onClear = () => { setStatus("all"); setQuery(""); };
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((i) => (status === "all" || i.status === status) && (!q || `${i.number} ${i.plan}`.toLowerCase().includes(q)));
  }, [invoices, status, query]);
  const yearTotal = invoices.filter((i) => i.status === "paid" && Date.now() - +new Date(i.date) < 365 * 86_400_000).reduce((s, i) => s + i.amount, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {money(yearTotal)} paid in the last 12 months · invoices go to your billing email the day they're issued.
        </p>
        <div className="flex items-center gap-2">
          <BarSearch value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Search invoices…" />
          <BarChip label="Status" value={status} options={STATUS} onChange={(v) => { setStatus(v); setPage(1); }} />
        </div>
      </div>
      <div data-table-frame className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead>Invoice</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>For</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableEmpty
                colSpan={6}
                kind={query || status !== "all" ? "filtered" : "empty"}
                title={query || status !== "all" ? "No invoices match" : "No invoices yet"}
                tip={query || status !== "all" ? "Try another status or search." : "Your first invoice shows up here after your first charge."}
                action={query || status !== "all" ? { label: "Clear filters", onClick: onClear } : undefined}
                compact
              />
            ) : (
              rows.slice((page - 1) * size, page * size).map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell><span className="font-mono text-xs font-medium text-foreground">{inv.number}</span></TableCell>
                  <TableCell className="text-foreground">{fmtDate(inv.date)}</TableCell>
                  <TableCell className="text-foreground">{inv.plan}</TableCell>
                  <TableCell><StatusDot tone={INVOICE_STATUS[inv.status].tone} label={INVOICE_STATUS[inv.status].label} /></TableCell>
                  <TableCell className="text-right tabular-nums text-foreground">{money(inv.amount, true)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {inv.status === "failed" && <Button size="xs" onClick={() => a.openInvoice(inv.id)}>Pay now</Button>}
                      <Button size="xs" variant="ghost" onClick={() => a.openInvoice(inv.id)}><Eye className="mr-1 h-3.5 w-3.5" /> View</Button>
                      <Button size="xs" variant="ghost" onClick={() => downloadInvoice(inv)}><Download className="mr-1 h-3.5 w-3.5" /> Download</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination page={page} pageSize={size} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={setSize} />
      </div>
    </div>
  );
}
