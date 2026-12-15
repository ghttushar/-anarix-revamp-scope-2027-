import { useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { ReasonMark, WithReason } from "@/components/kit/DisabledHint";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { ProfitabilityProduct } from "@/types/profitability";
import { useCurrency } from "@/contexts/CurrencyContext";
import { ScrubInput } from "@/components/motion/ScrubInput";
import { HoldButton } from "@/components/motion/HoldButton";

interface COGSEditModalProps {
  product: ProfitabilityProduct | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (productId: string, newCogs: number) => void;
}

export function COGSEditModal({ product, isOpen, onClose, onSave }: COGSEditModalProps) {
  const { formatCurrency } = useCurrency();
  const [cogsValue, setCogsValue] = useState("");
  const cogsWhy = !cogsValue ? "Enter the new cost to save" : parseFloat(cogsValue) < 0 ? "Cost can't be below zero" : null;

  const handleOpen = () => {
    if (product) setCogsValue(product.cogs.toString());
  };

  const handleSave = () => {
    if (product && cogsValue) {
      onSave(product.id, parseFloat(cogsValue));
      onClose();
    }
  };

  if (!product) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); else handleOpen(); }}>
      <DialogContent className="max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="text-base">Edit COGS</DialogTitle>
          <DialogDescription className="sr-only">Edit cost of goods sold for this product</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <img
              src={product.image}
              alt={product.name}
              className="h-12 w-12 rounded-md border border-border object-cover flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="font-medium text-foreground text-sm line-clamp-1">{product.name}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{product.itemId}</span>
                <span>•</span>
                <span>{product.sku}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md bg-muted/70 px-3 py-2">
            <span className="text-sm text-muted-foreground">Current COGS</span>
            <span className="font-medium text-foreground">{formatCurrency(product.cogs)}</span>
          </div>

          <div>
            <label htmlFor="cogs-new" className="text-sm text-muted-foreground mb-1 block">New COGS value</label>
            <ScrubInput
              value={cogsValue === "" ? undefined : parseFloat(cogsValue)}
              onChange={(v) => setCogsValue(v === undefined ? "" : String(v))}
              step={0.01}
              pxPerStep={3}
              min={0}
              placeholder="e.g. 4.20"
              id="cogs-new"
            />
          </div>
        </div>
        <DialogFooter className="items-center sm:space-x-0 gap-2">
          <Button variant="text" onClick={onClose}>Cancel</Button>
          <WithReason reason={cogsWhy}>
            <HoldButton tone="primary" size="default" doneLabel="COGS saved" onConfirm={async () => { await mockRequest(); handleSave(); }} disabled={Boolean(cogsWhy)}>
              <ReasonMark show={Boolean(cogsWhy)} />Save COGS
            </HoldButton>
          </WithReason>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
