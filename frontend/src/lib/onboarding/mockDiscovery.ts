import { mockRequest } from "@/lib/mockApi";
import type { AccountKind, ConnLink } from "@/contexts/AccountContext";
import type { AmazonRegion, WalmartCountry } from "./regions";

/*
  What a (simulated) authorization finds. Deterministic, so every run shows the same mix of the cases real
  onboarding hits:
   - most countries come back with catalog + ads connected
   - MX (Amazon seller): sells there, but advertising was never activated
   - IT (Amazon seller): ads access is view-only (bids can't be changed until the admin grants Editor)
   - UK (Amazon vendor): an ads profile exists, but the vendor catalog wasn't authorized for Europe
  Errors (wrong region, not the primary user, expired code) come from the `fail` hook in the consent sheet.
*/

export interface FoundCountry {
  /** The saved store's id (Settings); onboarding rows are keyed by code. */
  id?: string;
  code: string;
  storeName: string;
  ads: ConnLink;
  catalog: ConnLink;
}

export interface FoundAccount {
  key: string;
  marketplace: "amazon" | "walmart";
  kind: AccountKind;
  region: string;
  name: string;
  merchantId: string;
  countries: FoundCountry[];
}

export type ConnectError = "wrong-region" | "not-primary" | "code-expired" | "no-ads-access";

export const ERROR_COPY: Record<ConnectError, { title: string; body: string }> = {
  "wrong-region": {
    title: "That login belongs to a different region",
    body: "The account you signed in with sells in another region. Pick its region (or add it) and connect again.",
  },
  "not-primary": {
    title: "Only the account's primary user or an admin can authorize",
    body: "Ask them to connect it, or send them an invite and they'll finish this step for you.",
  },
  "code-expired": {
    title: "The sign-in took too long",
    body: "Amazon's authorization code lasts 5 minutes. Start again and approve in one go.",
  },
  "no-ads-access": {
    title: "This login can't see the ad account",
    body: "Sign in with a user who has Editor access in the advertising console, or ask the admin to add one.",
  },
};

const ids = (seed: string, n = 15) => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let out = "";
  while (out.length < n) {
    h = (h * 1103515245 + 12345) >>> 0;
    out += String(h % 10);
  }
  return out;
};

const ok = (id: string, access: "editor" | "viewer" = "editor"): ConnLink => ({ status: "connected", id, access });

/** The countries an Amazon account sells in, per region (a believable subset, not every country). */
const AMAZON_FOOTPRINT: Record<AmazonRegion, string[]> = { NA: ["US", "CA", "MX"], EU: ["UK", "DE", "FR", "IT"], FE: ["JP"] };

export async function discoverAmazon(kind: "seller" | "vendor", region: AmazonRegion, brand: string): Promise<FoundAccount> {
  await mockRequest(undefined, 1100);
  const sellerId = kind === "seller" ? `A${ids(brand + region, 12).replace(/(\d)/g, (d) => "ABCDEFGHJK"[+d])}` : `amzn1.vg.${ids(brand + region, 6)}`;
  const footprint = kind === "vendor" ? (region === "NA" ? ["US", "CA"] : region === "EU" ? ["UK", "DE"] : ["JP"]) : AMAZON_FOOTPRINT[region];
  const countries: FoundCountry[] = footprint.map((code) => {
    const profile = ids(brand + kind + code);
    let ads = ok(profile);
    let catalog: ConnLink = ok(sellerId);
    if (kind === "seller" && code === "MX") ads = { status: "missing", note: "Advertising isn't activated in Mexico yet. Turn it on in the ads console, then sync." };
    if (kind === "seller" && code === "IT") ads = { ...ok(profile, "viewer"), note: "View-only ads access: reports work, but bids and budgets can't be changed." };
    if (kind === "vendor" && code === "UK") catalog = { status: "missing", note: "Ads found, but Vendor Central Europe isn't authorized. Authorize EU to see sales." };
    return { code, storeName: `${brand} ${code}`, ads, catalog };
  });
  return {
    key: `amazon-${kind}-${region}`,
    marketplace: "amazon",
    kind,
    region,
    name: `${brand} ${kind === "seller" ? "Seller" : "Vendor"} ${region}`,
    merchantId: sellerId,
    countries,
  };
}

/** Walmart Marketplace (3P): US by OAuth, CA / MX by API keys. */
export async function discoverWalmartSeller(country: WalmartCountry, brand: string): Promise<FoundAccount> {
  await mockRequest(undefined, 1000);
  const partner = ids(brand + "wm" + country, 11);
  return {
    key: `walmart-seller-${country}`,
    marketplace: "walmart",
    kind: "seller",
    region: country,
    name: `${brand} Walmart ${country}`,
    merchantId: partner,
    countries: [{ code: country, storeName: `${brand} Walmart ${country}`, ads: { status: "missing", note: "Add Walmart Connect to see ad data." }, catalog: ok(partner) }],
  };
}

/** Walmart Connect: after the Ad Center admin adds Anarix as a partner, the advertiser IDs show up. */
export async function checkWalmartConnect(brand: string): Promise<{ advertiserId: string; name: string }[]> {
  await mockRequest(undefined, 1400);
  return [{ advertiserId: ids(brand + "wc", 6), name: `${brand} (Sponsored Search)` }];
}
