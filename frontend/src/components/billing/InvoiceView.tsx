import { useState } from "react";
import { Download, Lock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusDot, type StatusTone } from "@/components/kit/StatusDot";
import { CardPicker } from "@/components/billing/CardPicker";
import { fmtDate, useBilling } from "@/contexts/BillingContext";
import type { Invoice } from "@/data/mockInvoices";
import { money } from "@/data/billingPlans";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";

export const INVOICE_STATUS: Record<Invoice["status"], { tone: StatusTone; label: string }> = {
  paid: { tone: "positive", label: "Paid" },
  pending: { tone: "info", label: "Pending" },
  failed: { tone: "danger", label: "Payment failed" },
  refunded: { tone: "muted", label: "Refunded" },
};

export const downloadInvoice = (inv: Invoice) =>
  toast.success(`Downloaded ${inv.number}.pdf`, { description: "Check your downloads folder." });

/**
 * An invoice, in the app: who it's from and to, the lines, tax, total, and the card it went on. A failed one
 * carries its own Pay now with the card picker, so fixing it is one step.
 */
export function InvoiceView({ invoice, onClose }: { invoice: Invoice | null; onClose: () => void }) {
  const { details, payInvoice, defaultCard } = useBilling();
  const [cardId, setCardId] = useState<string | undefined>(defaultCard?.id);
  const [paying, setPaying] = useState(false);
  if (!invoice) return null;
  const status = INVOICE_STATUS[invoice.status];
  const subtotal = invoice.lines.reduce((a, l) => a + l.amount, 0);

  const pay = async () => {
    setPaying(true);
    try {
      await mockRequest(undefined, 1000);
      payInvoice(invoice.id, cardId);
      toast.success(`${invoice.number} is paid`, { description: "Your account is back in good standing." });
      onClose();
    } finally {
      setPaying(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !paying && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3 pr-6">
            <DialogTitle className="font-mono text-base">{invoice.number}</DialogTitle>
            <StatusDot tone={status.tone} label={status.label} />
          </div>
          <DialogDescription>Issued {fmtDate(invoice.date)}{invoice.paidWith ? ` · ${invoice.status === "failed" ? "Tried" : "Paid with"} ${invoice.paidWith}` : ""}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <p className="mb-1 font-medium text-foreground">From</p>
            <p className="text-muted-foreground">Anarix Inc.<br />2261 Market Street #4521<br />San Francisco, CA 94114</p>
          </div>
          <div>
            <p className="mb-1 font-medium text-foreground">Billed to</p>
            <p className="text-muted-foreground">
              {details.company}<br />{details.address1}<br />{details.city}, {details.region} {details.postal}<br />{details.email}
              {details.taxId && <><br />Tax ID {details.taxId}</>}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border">
          <ul className="divide-y divide-border text-sm">
            {invoice.lines.map((l, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 px-4 py-2">
                <span className="text-foreground">{l.label}{l.period && <span className="text-muted-foreground"> · {l.period}</span>}</span>
                <span className="tabular-nums text-foreground">{money(l.amount, true)}</span>
              </li>
            ))}
            <li className="flex justify-between px-4 py-2 text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{money(subtotal, true)}</span></li>
            <li className="flex justify-between px-4 py-2 text-muted-foreground"><span>Tax</span><span className="tabular-nums">{money(0, true)}</span></li>
            <li className="flex justify-between bg-muted/30 px-4 py-3 font-medium text-foreground">
              <span>{invoice.status === "refunded" ? "Refunded" : invoice.status === "failed" ? "Amount due" : "Total"}</span>
              <span className="tabular-nums">{money(invoice.amount, true)}</span>
            </li>
          </ul>
        </div>

        {invoice.status === "failed" && <CardPicker value={cardId} onChange={setCardId} disabled={paying} />}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="text" onClick={() => downloadInvoice(invoice)} disabled={paying}><Download className="mr-1.5 h-3.5 w-3.5" /> Download PDF</Button>
          {invoice.status === "failed" ? (
            <Button onClick={pay} loading={paying}><Lock className="mr-1.5 h-3.5 w-3.5" /> Pay {money(invoice.amount, true)} now</Button>
          ) : (
            <Button onClick={onClose}>Done</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
