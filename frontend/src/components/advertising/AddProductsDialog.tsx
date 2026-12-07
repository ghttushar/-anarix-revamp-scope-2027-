import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import StepProducts from "@/legacy/app/components/pages/advertising-page/campaign-creator/steps/step-products";
import { EMPTY_DRAFT, flattenProducts, productsFor } from "@/legacy/app/components/pages/advertising-page/campaign-creator/campaign-creator.types";
import "@/legacy/app/components/pages/advertising-page/campaign-creator/campaign-creator.css";

interface AddProductsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the products go, e.g. the ad group's name. */
  target?: string;
}

/**
 * Campaign Manager's "Add product ad": the same All Products / Added Products picker as Campaign Creator's Products
 * step, in a popup and without product groups.
 */
export function AddProductsDialog({ open, onOpenChange, target }: AddProductsDialogProps) {
  const products = useMemo(() => productsFor("amazon"), []);
  const [productIds, setProductIds] = useState<string[]>([]);
  const draft = useMemo(() => ({ ...EMPTY_DRAFT, marketplace: "amazon" as const, productIds, productGroups: [] }), [productIds]);
  const selectedProducts = useMemo(() => flattenProducts(products).filter((p) => productIds.includes(p.id)), [products, productIds]);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setProductIds([]);
  };
  const add = () => {
    const n = productIds.length;
    toast.success(`${n} product ad${n === 1 ? "" : "s"} added${target ? ` to ${target}` : ""}`);
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="flex max-h-[92vh] w-[96vw] max-w-[1320px] flex-col gap-0 p-0">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle>Add products</DialogTitle>
          <DialogDescription>{target ? `They run as product ads in ${target}.` : "Pick the products to advertise."}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto bg-background px-6 py-4">
          <StepProducts
            plain
            tableHeight={400}
            draft={draft}
            products={products}
            selectedProducts={selectedProducts}
            onChange={(patch) => patch.productIds && setProductIds(patch.productIds)}
          />
        </div>
        <DialogFooter className="border-t border-border px-6 py-3">
          <Button variant="text" size="sm" onClick={() => close(false)}>Cancel</Button>
          <Button size="sm" disabled={productIds.length === 0} onClick={add}>
            Add {productIds.length > 0 ? `${productIds.length} ` : ""}product{productIds.length === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
