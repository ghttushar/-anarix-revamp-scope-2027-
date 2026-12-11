import { useState } from "react";
import { AlertTriangle, Link2, Plus, RotateCcw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { useSession } from "@/contexts/SessionContext";
import { AMAZON_REGIONS, countryName, type AmazonRegion } from "@/lib/onboarding/regions";
import { discoverAmazon } from "@/lib/onboarding/mockDiscovery";
import { toast } from "@/lib/toast";
import { ConsentSheet, type ConsentProvider } from "./ConsentSheet";
import { ConnectCard, FoundSummary, GroupHeading } from "./parts";
import { has1p, has3p, mergeFound, withLinks, type Draft } from "./draft";

type Patch = (p: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => void;

const PERMS = {
  seller: ["Orders, sales and fees (for profit)", "Inventory and catalog listings", "Marketplaces you sell in", "Read-only: Anarix never changes listings or prices"],
  vendor: ["Retail sales, traffic and inventory reports", "Purchase orders and net PPM", "Catalog and brand analytics", "Read-only: Anarix never changes your vendor account"],
};

const KIND_COPY = {
  seller: { product: "Seller Central", title: "Your seller account", hint: "Your own sales, fees and inventory, plus your Amazon Ads." },
  vendor: { product: "Vendor Central", title: "Your vendor account", hint: "What Amazon buys from you and sells, plus your Amazon Ads." },
};

/** "United States, Canada, Mexico and Brazil" */
const listCountries = (codes: string[]) => {
  const names = codes.map(countryName);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
};

/**
 * Step: connect Amazon, as a short checklist. One card per region (one Amazon sign-in covers every country in it);
 * the likely region shows first, others are one tap away. What each sign-in found sits on its card as store chips.
 */
export function AmazonConnect({ draft, patch }: { draft: Draft; patch: Patch }) {
  const mode = draft.markets.amazon;
  const kinds = [has3p(mode) && ("seller" as const), has1p(mode) && ("vendor" as const)].filter(Boolean) as ("seller" | "vendor")[];
  const tree = withLinks(draft);
  const both = mode === "hybrid" && tree.some((a) => a.marketplace === "amazon" && a.kind === "seller") && tree.some((a) => a.marketplace === "amazon" && a.kind === "vendor");

  return (
    <div className="space-y-8">
      <AdminTip />
      {kinds.map((k) => (
        <KindGroup key={k} kind={k} draft={draft} patch={patch} showHeading={kinds.length > 1} />
      ))}
      {both && (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary-text">
            <Link2 className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">Treat them as one brand</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Reports show seller and vendor sales side by side, matched product by product.</p>
          </div>
          <Switch checked={draft.linked} onCheckedChange={(linked) => patch({ linked })} aria-label="Treat seller and vendor as one brand" />
        </div>
      )}
    </div>
  );
}

function KindGroup({ kind, draft, patch, showHeading }: { kind: "seller" | "vendor"; draft: Draft; patch: Patch; showHeading: boolean }) {
  const [consent, setConsent] = useState<AmazonRegion | null>(null);
  const copy = KIND_COPY[kind];
  const regions = draft.regions[kind];
  const brand = draft.workspace.name || "Your brand";
  const found = withLinks(draft).filter((a) => a.marketplace === "amazon" && a.kind === kind);
  const foundIn = (r: AmazonRegion) => found.find((a) => a.region === r);
  const others = AMAZON_REGIONS.filter((r) => !regions.includes(r.id));
  const setRegions = (next: AmazonRegion[]) => patch((d) => ({ regions: { ...d.regions, [kind]: next } }));

  const provider = (r: AmazonRegion): ConsentProvider => {
    const reg = AMAZON_REGIONS.find((x) => x.id === r)!;
    return {
      marketplace: "amazon",
      product: copy.product,
      host: kind === "seller" ? reg.host : reg.host.replace("sellercentral", "vendorcentral"),
      scopeLabel: `${reg.name} · ${reg.countries.join(", ")}`,
      permissions: PERMS[kind],
      ads: true,
    };
  };

  return (
    <section>
      {showHeading && <GroupHeading title={copy.title} hint={copy.hint} />}
      <div className="space-y-2.5">
        {AMAZON_REGIONS.filter((r) => regions.includes(r.id)).map((r) => {
          const acc = foundIn(r.id);
          return (
            <ConnectCard
              key={r.id}
              icon={<MarketplaceMark marketplace="amazon" size={18} />}
              status={acc ? "done" : "idle"}
              title={`${copy.product} · ${r.name}`}
              body={acc ? "Connected. New sales and ads start syncing as soon as you finish." : `One sign-in covers ${listCountries(r.countries)}.`}
              action={
                acc ? (
                  <Button size="xs" variant="ghost" onClick={() => setConsent(r.id)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Reconnect
                  </Button>
                ) : (
                  <>
                    {regions.length > 1 && (
                      <Button size="icon-sm" variant="ghost" onClick={() => setRegions(regions.filter((x) => x !== r.id))} aria-label={`Remove ${r.name}`}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button size="sm" onClick={() => setConsent(r.id)}>
                      Connect
                    </Button>
                  </>
                )
              }
            >
              {acc && <FoundSummary countries={acc.countries} />}
            </ConnectCard>
          );
        })}
      </div>
      {others.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-2xs text-muted-foreground">Sell in other regions too?</span>
          {others.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRegions([...regions, r.id])}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-2xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <Plus className="h-3 w-3" /> {r.name}
            </button>
          ))}
        </div>
      )}

      {consent && (
        <ConsentSheet
          open={!!consent}
          onOpenChange={(o) => !o && setConsent(null)}
          provider={provider(consent)}
          run={() => discoverAmazon(kind, consent, brand)}
          onDone={(acc) => {
            patch((d) => ({ found: mergeFound(d.found, [acc]) }));
            const notes = acc.countries.filter((c) => c.ads.note || c.catalog.note).length;
            toast.success(`${copy.product} connected`, {
              description: `${acc.countries.length} ${acc.countries.length === 1 ? "store" : "stores"} found${notes ? `, ${notes} to finish later` : ""}.`,
            });
          }}
        />
      )}
    </section>
  );
}

/** Before the first sign-in: the one thing that trips people up, plus a way out if you're not the admin. */
function AdminTip() {
  const { user, workspace } = useSession();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-muted/50 px-4 py-3">
      <ShieldCheck className="h-4 w-4 shrink-0 text-primary-text" />
      <p className="min-w-0 flex-1 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Sign in as the account owner or an admin.</span> Amazon only lets them approve apps. We only read data; nothing gets changed.
      </p>
      <Button
        size="xs"
        variant="text"
        onClick={() => {
          const text = `${user?.firstName ?? "A teammate"} asked you to connect ${workspace?.name ?? "our"} Amazon account to Anarix: https://app.anarix.ai/invite/connect`;
          navigator.clipboard?.writeText(text).catch(() => undefined);
          toast.success("Invite link copied", { description: "Send it to your admin; they'll land right on this step." });
        }}
      >
        Not the admin? Copy invite
      </Button>
    </div>
  );
}

/** Inline warnings under a country row (ads not activated, view-only, catalog not authorized). Settings › Accounts uses it. */
export function Notes({ notes }: { notes: (string | undefined)[] }) {
  const list = notes.filter(Boolean) as string[];
  if (!list.length) return null;
  return (
    <div className="mt-1.5 space-y-1 pl-[34px]">
      {list.map((n) => (
        <p key={n} className="flex items-start gap-1.5 text-2xs text-muted-foreground">
          <AlertTriangle className="mt-px h-3 w-3 shrink-0 text-warning" />
          {n}
        </p>
      ))}
    </div>
  );
}
