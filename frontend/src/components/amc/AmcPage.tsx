import { useState, type ReactNode } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { AppTaskbar, type BarCrumb, type BarFilter } from "@/components/layout/AppTaskbar";
import { Button } from "@/components/ui/button";
import { AnxAmc } from "@/components/icons";
import { amcAdsAccounts, amcDspAccounts, type AmcInstanceRequestStatus } from "@/data/mockAMC";
import { amcActions, instancesFor, useAmc } from "@/lib/amc/store";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface AmcPageProps {
  children: ReactNode;
  /** Level pages (a run, an audience, a report) say where they sit. */
  breadcrumbs?: BarCrumb[];
  search?: { value: string; onChange: (value: string) => void; placeholder?: string };
  /** "fill": the content fills the page to its bottom line (tables). "flow": a form that ends in a StepFooter. */
  layout?: "fill" | "flow" | "auto";
  /** Hide the instance select (pages that list every instance). */
  hideInstance?: boolean;
}

/**
 * Every AMC page: the page bar with the AMC scope (Instance, Sponsored account, DSP account as quiet dropdown chips),
 * then the page, or the "Welcome to AMC" instance request when the Sponsored account has no AMC instance yet.
 */
export function AmcPage({ children, breadcrumbs, search, layout = "auto", hideInstance }: AmcPageProps) {
  const amc = useAmc();
  const instances = instancesFor(amc.adsAccountId);
  const hasInstance = !!amc.instanceId && instances.some((i) => i.instanceId === amc.instanceId);

  const filters: BarFilter[] = [
    ...(!hideInstance && instances.length
      ? [{ key: "instance", label: "Instance", value: amc.instanceId ?? "", onChange: (v: string) => amcActions.setInstance(v), options: instances.map((i) => ({ value: i.instanceId, label: i.instanceName, description: i.instanceId })), menuWidth: 300 }]
      : []),
    { key: "ads", label: "Sponsored account", value: amc.adsAccountId, onChange: (v: string) => amcActions.setAdsAccount(v), options: amcAdsAccounts.map((a) => ({ value: a.id, label: a.name })) },
    { key: "dsp", label: "DSP account", value: amc.dspAccountId, onChange: (v: string) => amcActions.setDspAccount(v), options: amcDspAccounts.map((a) => ({ value: a.id, label: a.name })) },
  ];

  return (
    <AppLayout>
      <div className={cn("flex flex-col gap-6", layout === "fill" ? "h-full min-h-0" : "min-h-full")}>
        <AppTaskbar breadcrumbs={breadcrumbs} filters={filters} search={hasInstance ? search : undefined} />
        {hasInstance ? children : <AmcWelcome adsAccountId={amc.adsAccountId} status={amc.instanceRequests[amc.adsAccountId]} />}
      </div>
    </AppLayout>
  );
}

const STATUS_COPY: Record<AmcInstanceRequestStatus, string> = {
  INITIATED: "Your instance request has been initiated. We'll provide further updates from our side.",
  "IN PROGRESS": "Your instance request is in progress. We'll provide further updates from our side.",
  "AMAZON PROCESSING": "Your instance request is in Amazon Processing phase. We'll provide further updates from our side.",
};

/** No AMC instance on this account yet: ask Anarix to set one up, then show where the request stands. */
function AmcWelcome({ adsAccountId, status }: { adsAccountId: string; status?: AmcInstanceRequestStatus }) {
  const [sending, setSending] = useState(false);
  const request = async () => {
    setSending(true);
    try {
      await mockRequest();
      amcActions.requestInstance(adsAccountId);
      toast.success("Instance requested", { description: "Our team will generate an instance for you within 24 hours." });
    } catch {
      toast.error("Request wasn't sent", { description: "Nothing changed — try again." });
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="flex flex-1 items-center justify-center rounded-lg border border-border bg-card px-6 py-16">
      <div className="flex max-w-md flex-col items-center gap-2 text-center">
        <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-tint text-primary-text">
          <AnxAmc className="h-5 w-5" />
        </span>
        <h2 className="text-lg font-semibold text-foreground">Welcome to AMC</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {status ? STATUS_COPY[status] : "Our team will generate an instance for you within 24 hours. We'll provide updates from our side."}
        </p>
        {!status && (
          <Button size="xs" className="mt-2" loading={sending} onClick={request}>
            Request an instance
          </Button>
        )}
      </div>
    </div>
  );
}
