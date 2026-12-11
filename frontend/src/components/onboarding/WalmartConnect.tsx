import { useState } from "react";
import {
  Copy,
  KeyRound,
  Loader2,
  Megaphone,
  Package,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, useFieldValidation } from "@/components/kit";
import { PasswordInput } from "@/components/auth/AuthShell";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import {
  checkWalmartConnect,
  discoverWalmartSeller,
} from "@/lib/onboarding/mockDiscovery";
import {
  WALMART_COUNTRIES,
  type WalmartCountry,
} from "@/lib/onboarding/regions";
import type { ConnLink } from "@/contexts/AccountContext";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { TreeAccount } from "./AccountTree";
import { ConsentSheet } from "./ConsentSheet";
import { ConnectCard, FoundSummary, GroupHeading, Segmented } from "./parts";
import { HowSteps, SetupDialog } from "./SetupDialog";
import { has1p, has3p, mergeFound, type Draft } from "./draft";

const PARTNER = { name: "Anarix", id: "10489" };

type Patch = (p: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => void;

/** Ads from Walmart Connect onto every Walmart country found so far. */
function withAds(
  found: TreeAccount[],
  adv?: { advertiserId: string }[],
): TreeAccount[] {
  if (!adv?.length) return found;
  const ads: ConnLink = {
    status: "connected",
    id: adv[0].advertiserId,
    access: "editor",
  };
  return found.map((a) =>
    a.marketplace === "walmart"
      ? { ...a, countries: a.countries.map((c) => ({ ...c, ads })) }
      : a,
  );
}

/**
 * Step: connect Walmart. Two groups, because Walmart keeps them apart: Sales (Marketplace and/or Supplier One) and
 * Advertising (Walmart Connect). Each piece is one card; anything technical opens in a small setup dialog.
 */
export function WalmartConnect({
  draft,
  patch,
}: {
  draft: Draft;
  patch: Patch;
}) {
  const mode = draft.markets.walmart;
  return (
    <div className="space-y-8">
      <section>
        <GroupHeading
          title="Sales"
          hint="Orders, fees and inventory, so profit adds up."
        />
        <div className="space-y-2.5">
          {has3p(mode) && <MarketplaceCard draft={draft} patch={patch} />}
          {has1p(mode) && <SupplierCard draft={draft} patch={patch} />}
        </div>
      </section>
      <section>
        <GroupHeading
          title="Advertising"
          hint="Your Sponsored Search campaigns from Walmart Connect. Skip it if you don't advertise yet."
        />
        <AdsCard draft={draft} patch={patch} />
      </section>
    </div>
  );
}

/* ── Sales: Walmart Marketplace (3P) ─────────────────────────────────────────────────────────────────────────── */

function MarketplaceCard({ draft, patch }: { draft: Draft; patch: Patch }) {
  const [consent, setConsent] = useState(false);
  const [keys, setKeys] = useState(false);
  const brand = draft.workspace.name || "Your brand";
  const found = draft.found.filter(
    (a) => a.marketplace === "walmart" && a.kind === "seller",
  );
  const isFound = (c: WalmartCountry) => found.some((a) => a.region === c);
  const keyCountries = WALMART_COUNTRIES.filter(
    (c) => !c.oauth && !isFound(c.id),
  );
  const add = (acc: TreeAccount) => {
    patch((d) => ({
      found: withAds(mergeFound(d.found, [acc]), d.walmartConnect),
    }));
    toast.success(
      `Walmart ${acc.region === "US" ? "US" : acc.region} connected`,
      { description: "Orders, fees and inventory will start syncing." },
    );
  };
  const usDone = isFound("US");

  return (
    <>
      <ConnectCard
        icon={<MarketplaceMark marketplace="walmart" size={18} />}
        status={found.length ? "done" : "idle"}
        title="Walmart Marketplace"
        body={
          found.length
            ? "Connected. Add another country any time."
            : "Sign in with your Walmart Seller Center login."
        }
        action={
          <>
            {keyCountries.length > 0 && (
              <Button size="xs" variant="text" onClick={() => setKeys(true)}>
                {usDone || !found.length
                  ? "Canada or Mexico?"
                  : "Add a country"}
              </Button>
            )}
            {!usDone && (
              <Button size="sm" onClick={() => setConsent(true)}>
                {found.length ? "Connect US" : "Connect"}
              </Button>
            )}
          </>
        }
      >
        {found.length > 0 && (
          <FoundSummary countries={found.flatMap((a) => a.countries)} />
        )}
      </ConnectCard>
      <ConsentSheet
        open={consent}
        onOpenChange={setConsent}
        provider={{
          marketplace: "walmart",
          product: "Walmart Marketplace",
          host: "login.account.wal-mart.com",
          scopeLabel: "Walmart Marketplace · United States",
          permissions: [
            "Items, inventory and prices",
            "Orders, returns and settlement reports (for profit)",
            "Read-only: Anarix never changes listings",
          ],
        }}
        run={() => discoverWalmartSeller("US", brand)}
        onDone={add}
      />
      {keyCountries.length > 0 && (
        <KeysDialog
          open={keys}
          onOpenChange={setKeys}
          countries={keyCountries.map((c) => c.id)}
          onDone={async (country) => {
            const acc = await discoverWalmartSeller(country, brand);
            add(acc);
            setKeys(false);
          }}
        />
      )}
    </>
  );
}

/** Canada and Mexico still connect with API keys from Seller Center: a short how-to, then two fields. */
function KeysDialog({
  open,
  onOpenChange,
  countries,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  countries: WalmartCountry[];
  onDone: (c: WalmartCountry) => Promise<void>;
}) {
  const [country, setCountry] = useState<WalmartCountry>(countries[0]);
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = useFieldValidation({
    id: (x) => (x.trim().length >= 8 ? null : "Paste the full Client ID"),
    secret: (x) =>
      x.trim().length >= 8
        ? null
        : "Paste the Client Secret (Walmart shows it once, when you create it)",
  });
  const c = countries.includes(country) ? country : countries[0];
  const name = WALMART_COUNTRIES.find((x) => x.id === c)?.name;

  return (
    <SetupDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<KeyRound className="h-4 w-4 text-primary-text" />}
      title="Connect Walmart Canada or Mexico"
      description="Walmart doesn't offer a sign-in here yet, so these connect with a key you create in Seller Center. About two minutes."
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          if (!v.validateAll({ id, secret })) return;
          setBusy(true);
          try {
            await onDone(c);
            setId("");
            setSecret("");
          } catch {
            setError(
              `Walmart didn't accept those keys. Check they're from Seller Center ${name} and still active.`,
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {countries.length > 1 && (
          <Segmented
            label="Country"
            value={c}
            onChange={(x) => setCountry(x as WalmartCountry)}
            options={countries.map((x) => ({
              id: x,
              label: WALMART_COUNTRIES.find((w) => w.id === x)!.name,
            }))}
          />
        )}
        <HowSteps
          steps={[
            <>
              In Seller Center {name}, open{" "}
              <span className="font-medium text-foreground">
                Settings › API Key Management
              </span>
              .
            </>,
            <>
              Create a key for{" "}
              <span className="font-medium text-foreground">
                {PARTNER.name}
              </span>
              , then copy both values below.
            </>,
          ]}
        />
        <div className="space-y-3">
          <Field label="Client ID" error={v.error("id")}>
            <Input
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-xs"
              value={id}
              onChange={(e) => setId(e.target.value)}
              {...v.bind("id", id)}
            />
          </Field>
          <Field label="Client secret" error={v.error("secret")}>
            <PasswordInput
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-xs"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              {...v.bind("secret", secret)}
            />
          </Field>
        </div>
        {error && <p className="text-2xs text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Connect {name}
          </Button>
        </div>
      </form>
    </SetupDialog>
  );
}

/* ── Sales: Supplier One (1P) ────────────────────────────────────────────────────────────────────────────────── */

/** Supplier One has no public sales API: our team sets up the data share, so this is a request, not a sign-in. */
function SupplierCard({ draft, patch }: { draft: Draft; patch: Patch }) {
  const [open, setOpen] = useState(false);
  const brand = draft.workspace.name || "Your brand";
  const requested = draft.found.some(
    (a) => a.marketplace === "walmart" && a.kind === "supplier",
  );
  const [supplierId, setSupplierId] = useState("");
  const v = useFieldValidation({
    sid: (x) =>
      /^\d{4,}$/.test(x.trim())
        ? null
        : "Use the number from Supplier One › Settings › Company",
  });

  return (
    <>
      <ConnectCard
        icon={<Package className="h-4 w-4 text-[#0071CE]" />}
        status={requested ? "pending" : "idle"}
        title="Walmart Supplier One"
        body={
          requested
            ? "Requested. We'll email you within a business day to finish it together."
            : "Walmart buys from you? Our team sets this one up with you; it takes about a day."
        }
        action={
          !requested && (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              Request setup
            </Button>
          )
        }
      />
      <SetupDialog
        open={open}
        onOpenChange={setOpen}
        icon={<Package className="h-4 w-4 text-primary-text" />}
        title="Set up Walmart Supplier One"
        description="Walmart doesn't let apps connect to supplier sales directly, so we set up the data share with you. Just tell us your Supplier ID."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!v.validateAll({ sid: supplierId })) return;
            const acc: TreeAccount = {
              key: "walmart-supplier-US",
              marketplace: "walmart",
              kind: "supplier",
              region: "US",
              name: `${brand} Supplier`,
              merchantId: supplierId.trim(),
              countries: [
                {
                  code: "US",
                  storeName: `${brand} Walmart 1P`,
                  ads: {
                    status: "missing",
                    note: "Add Walmart Connect to see ad data.",
                  },
                  catalog: {
                    status: "pending",
                    id: supplierId.trim(),
                    note: "Supplier One sales data is set up with you; we'll be in touch within a day.",
                  },
                },
              ],
            };
            patch((d) => ({
              found: withAds(mergeFound(d.found, [acc]), d.walmartConnect),
            }));
            setOpen(false);
            toast.success("Setup requested", {
              description: "We'll email you to finish the data share.",
            });
          }}
        >
          <Field
            label="Supplier ID"
            hint="Find it in Supplier One under Settings › Company."
            error={v.error("sid")}
          >
            <Input
              autoFocus
              inputMode="numeric"
              className="font-mono text-xs"
              placeholder="e.g. 41673"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              {...v.bind("sid", supplierId)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Request setup</Button>
          </div>
        </form>
      </SetupDialog>
    </>
  );
}

/* ── Advertising: Walmart Connect ────────────────────────────────────────────────────────────────────────────── */

/** Walmart Connect has no sign-in: an Ad Center admin adds Anarix as a partner, then we look for it. */
function AdsCard({ draft, patch }: { draft: Draft; patch: Patch }) {
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [missed, setMissed] = useState(false);
  const found = draft.walmartConnect;
  const brand = draft.workspace.name || "Your brand";
  const check = async () => {
    setChecking(true);
    setMissed(false);
    try {
      const adv = await checkWalmartConnect(brand);
      patch((d) => ({ walmartConnect: adv, found: withAds(d.found, adv) }));
      setOpen(false);
      toast.success("Walmart ads connected", {
        description: `${adv.length} ad account found and linked to your Walmart stores.`,
      });
    } catch {
      setMissed(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <ConnectCard
        icon={<Megaphone className="h-4 w-4 text-[#0071CE]" />}
        status={found ? "done" : "idle"}
        title="Walmart Connect"
        body={
          found
            ? `${found.map((a) => a.name).join(", ")} · linked to your Walmart stores.`
            : "Your Ad Center admin adds Anarix as a partner, then we find your ad accounts."
        }
        action={
          !found && (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              Set up
            </Button>
          )
        }
      />
      <SetupDialog
        open={open}
        onOpenChange={setOpen}
        icon={<Megaphone className="h-4 w-4 text-primary-text" />}
        title="Connect Walmart ads"
        description="Walmart Connect doesn't use a sign-in. An admin in Ad Center gives Anarix access once; it takes a minute."
      >
        <HowSteps
          steps={[
            <>
              Open{" "}
              <span className="font-medium text-foreground">
                Walmart Connect Ad Center
              </span>{" "}
              as an admin.
            </>,
            <>
              Go to{" "}
              <span className="font-medium text-foreground">
                Admin › Partner access
              </span>{" "}
              and choose Add partner.
            </>,
            <>
              Search for{" "}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(`${PARTNER.name} (Partner ID ${PARTNER.id})`)
                    .catch(() => undefined);
                  toast.success("Partner name copied");
                }}
                className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-px font-mono text-2xs text-foreground hover:bg-hover"
              >
                {PARTNER.name} · {PARTNER.id} <Copy className="h-3 w-3" />
              </button>{" "}
              and give it API access.
            </>,
          ]}
        />
        <div
          className={cn(
            "mt-5 flex items-center gap-3 rounded-lg px-3 py-2.5",
            missed ? "bg-destructive/[0.06]" : "bg-muted/50",
          )}
        >
          <span className="flex-1 text-2xs text-muted-foreground">
            {checking
              ? "Looking for ad accounts that added Anarix…"
              : missed
                ? "Not there yet. It can take a few minutes after the admin saves."
                : "Done in Ad Center? We'll look for it."}
          </span>
          <Button
            size="sm"
            variant={missed ? "outline" : "default"}
            onClick={check}
            disabled={checking}
          >
            {checking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : missed ? (
              <RotateCcw className="h-3.5 w-3.5" />
            ) : null}
            {missed ? "Check again" : "Check access"}
          </Button>
        </div>
      </SetupDialog>
    </>
  );
}
