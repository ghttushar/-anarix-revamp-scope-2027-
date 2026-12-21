import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { StepFooter } from "@/components/kit";
import { toast } from "@/lib/toast";
import { mockRequest } from "@/lib/mockApi";
import { mockCampaigns } from "@/data/mockCampaigns";
import { mockAdGroups } from "@/data/mockAdGroups";
import StepProducts from "@/legacy/app/components/pages/advertising-page/campaign-creator/steps/step-products";
import { EMPTY_DRAFT, flattenProducts, productsFor } from "@/legacy/app/components/pages/advertising-page/campaign-creator/campaign-creator.types";
import "@/legacy/app/components/pages/advertising-page/campaign-creator/campaign-creator.css";

/**
 * Add product ads: a page of its own (not a popup). The same All Products / Added Products picker as Campaign
 * Creator's Products step, without product groups: two compact tables with the shared table toolbar, running to the
 * page's line, no totals or pagination. Opened from an ad group (Campaign Manager › campaign › ad group › Add products)
 * or from Targeting.
 */
export default function AddProducts() {
  const { campaignId, adGroupId } = useParams();
  const navigate = useNavigate();
  const campaign = mockCampaigns.find((c) => c.id === campaignId);
  const adGroup = mockAdGroups.find((ag) => ag.id === adGroupId);
  const campaignName = campaign?.name || (campaignId ? `Campaign ${campaignId}` : undefined);
  const adGroupName = adGroup?.name || (adGroupId ? `Ad Group ${adGroupId}` : undefined);
  const back = adGroupId ? `/advertising/campaigns/${campaignId}/${adGroupId}` : "/advertising/targeting";

  const products = useMemo(() => productsFor("amazon"), []);
  const [productIds, setProductIds] = useState<string[]>([]);
  const draft = useMemo(() => ({ ...EMPTY_DRAFT, marketplace: "amazon" as const, productIds, productGroups: [] }), [productIds]);
  const selectedProducts = useMemo(() => flattenProducts(products).filter((p) => productIds.includes(p.id)), [products, productIds]);
  const n = productIds.length;
  // The date range lives in the page bar (like every page); the picker's figures follow it.
  const [range, setRange] = useState(() => {
    const to = new Date();
    const from = new Date(to);
    from.setDate(to.getDate() - 29);
    return { from, to };
  });
  const days = Math.max(1, Math.round((range.to.getTime() - range.from.getTime()) / 86_400_000) + 1);

  return (
    <AppLayout>
      <div className="flex min-h-full min-w-0 flex-1 flex-col gap-4">
        <PageHeader title="Advertising" />
        <AppTaskbar
          breadcrumbs={adGroupId ? [
            { label: "Campaign Manager", href: "/advertising/campaigns" },
            { label: campaignName ?? "", href: `/advertising/campaigns/${campaignId}` },
            { label: adGroupName ?? "", href: back },
            { label: "Add products" },
          ] : [
            { label: "Targeting", href: "/advertising/targeting" },
            { label: "Add products" },
          ]}
          showDateRange
          dateRangeOverride={range}
          onDateRangeOverrideChange={setRange}
        />
        <StepProducts
          plain
          days={days}
          heading={() => (
            <p className="mb-3 text-xs text-muted-foreground">
              {adGroupName ? <>They run as product ads in <span className="font-medium text-foreground">{adGroupName}</span>.</> : "Pick the products to advertise."}
            </p>
          )}
          draft={draft}
          products={products}
          selectedProducts={selectedProducts}
          onChange={(patch) => patch.productIds && setProductIds(patch.productIds)}
        />
        <StepFooter
          onBack={() => navigate(back)}
          backLabel={adGroupName ? "Back to ad group" : "Back"}
          nextLabel={`Add ${n > 0 ? `${n} ` : ""}product${n === 1 ? "" : "s"}`}
          nextDisabled={n === 0}
          reason="Add at least one product"
          nextAction={() => mockRequest()}
          nextMorph={{ working: "Adding", done: "Added" }}
          onNext={() => {
            toast.success(`${n} product ad${n === 1 ? "" : "s"} added${adGroupName ? ` to ${adGroupName}` : ""}`);
            navigate(back);
          }}
        />
      </div>
    </AppLayout>
  );
}
