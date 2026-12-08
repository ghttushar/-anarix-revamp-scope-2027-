import { useEffect, useState } from "react";
import { newAccountId, type ConnectedAccount } from "@/contexts/AccountContext";
import type { Workspace } from "@/contexts/SessionContext";
import type { AmazonRegion } from "@/lib/onboarding/regions";
import type { TreeAccount } from "./AccountTree";

/** How a brand sells on a marketplace: 3P (Seller), 1P (Vendor / Supplier) or both (hybrid, the "2P" of agency talk). */
export type SellMode = "3p" | "1p" | "hybrid";
export type StepId = "workspace" | "where" | "amazon" | "walmart" | "review";

export interface Draft {
  step: StepId;
  workspace: Workspace;
  markets: Partial<Record<"amazon" | "walmart", SellMode>>;
  /** Amazon regions chosen per account kind. */
  regions: { seller: AmazonRegion[]; vendor: AmazonRegion[] };
  found: TreeAccount[];
  /** Country rows left out of the import: "accKey:code". */
  off: string[];
  /** Hybrid brands: link the 1P and 3P accounts as one brand. */
  linked: boolean;
  defaultStore?: string;
  walmartConnect?: { advertiserId: string; name: string }[];
}

export const STEP_LABEL: Record<StepId, string> = {
  workspace: "Your workspace",
  where: "Where you sell",
  amazon: "Connect Amazon",
  walmart: "Connect Walmart",
  review: "Review & import",
};

export function stepsFor(d: Draft, mode: "onboard" | "add"): StepId[] {
  const s: StepId[] = mode === "onboard" ? ["workspace", "where"] : ["where"];
  if (d.markets.amazon) s.push("amazon");
  if (d.markets.walmart) s.push("walmart");
  s.push("review");
  return s;
}

export const has3p = (m?: SellMode) => m === "3p" || m === "hybrid";
export const has1p = (m?: SellMode) => m === "1p" || m === "hybrid";

/** The Amazon region a timezone most likely sells in, so the first card shown is usually the right one. */
export function regionForTimezone(tz: string): AmazonRegion {
  if (/^(Asia\/(Tokyo|Singapore)|Australia\/)/.test(tz)) return "FE";
  if (/^(Europe\/|Asia\/(Kolkata|Calcutta|Dubai))/.test(tz)) return "EU";
  return "NA";
}

export function emptyDraft(workspace: Workspace, preset?: "amazon" | "walmart"): Draft {
  const r = regionForTimezone(workspace.timezone);
  return {
    step: preset ? "where" : "workspace",
    workspace,
    markets: preset ? { [preset]: "3p" } : {},
    regions: { seller: [r], vendor: [r] },
    found: [],
    off: [],
    linked: true,
    defaultStore: undefined,
  };
}

/** A draft kept in localStorage, so a reload mid-onboarding comes back to the same step. */
export function useDraft(key: string, initial: () => Draft) {
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as Draft) : initial();
    } catch {
      return initial();
    }
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(draft));
  }, [key, draft]);
  const patch = (p: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => setDraft((d) => ({ ...d, ...(typeof p === "function" ? p(d) : p) }));
  return { draft, patch, reset: () => localStorage.removeItem(key) };
}

/** The found accounts with hybrid pairs joined (first 3P ↔ first 1P on each marketplace) when `linked` is on. */
export function withLinks(d: Draft): TreeAccount[] {
  const out = d.found.map((a) => ({ ...a, linkedKey: undefined as string | undefined }));
  if (!d.linked) return out;
  for (const mp of ["amazon", "walmart"] as const) {
    if (d.markets[mp] !== "hybrid") continue;
    const p3 = out.find((a) => a.marketplace === mp && a.kind === "seller");
    const p1 = out.find((a) => a.marketplace === mp && a.kind !== "seller");
    if (p3 && p1) {
      p3.linkedKey = p1.key;
      p1.linkedKey = p3.key;
    }
  }
  return out;
}

/** Merges newly found accounts in by key (re-authorizing a region replaces it). */
export function mergeFound(found: TreeAccount[], add: TreeAccount[]) {
  const keys = new Set(add.map((a) => a.key));
  return [...found.filter((a) => !keys.has(a.key)), ...add];
}

/** The draft as accounts to save, plus which store to open on. */
export function buildAccounts(d: Draft): { accounts: ConnectedAccount[]; select?: { accountId: string; storeId: string } } {
  const tree = withLinks(d);
  const idOf = new Map(tree.map((a) => [a.key, newAccountId()]));
  let select: { accountId: string; storeId: string } | undefined;
  const accounts: ConnectedAccount[] = [];
  for (const a of tree) {
    const countries = a.countries.filter((c) => !d.off.includes(`${a.key}:${c.code}`));
    if (!countries.length) continue;
    const id = idOf.get(a.key)!;
    const stores = countries.map((c) => {
      const storeId = `${id}:${c.code.toLowerCase()}`;
      if (d.defaultStore === `${a.key}:${c.code}`) select = { accountId: id, storeId };
      return { id: storeId, name: c.storeName, region: c.code, status: "connected" as const, ads: c.ads, catalog: c.catalog };
    });
    const anyAds = countries.find((c) => c.ads.status === "connected");
    const anyCat = countries.find((c) => c.catalog.status === "connected");
    accounts.push({
      id,
      marketplace: a.marketplace,
      kind: a.kind,
      accountType: a.kind === "seller" ? "seller" : "vendor",
      merchantName: a.name,
      merchantId: a.merchantId,
      region: a.region,
      status: "connected",
      lastSync: new Date().toISOString(),
      ads: anyAds ? { status: "connected", id: anyAds.ads.id } : { status: "missing" },
      catalog: anyCat ? { status: "connected", id: anyCat.catalog.id } : countries[0].catalog,
      linkedAccountId: a.linkedKey && idOf.get(a.linkedKey),
      stores,
    });
  }
  // a linked partner that wasn't imported can't stay linked
  const ids = new Set(accounts.map((a) => a.id));
  accounts.forEach((a) => {
    if (a.linkedAccountId && !ids.has(a.linkedAccountId)) a.linkedAccountId = undefined;
  });
  if (!select && accounts[0]) select = { accountId: accounts[0].id, storeId: accounts[0].stores![0].id };
  return { accounts, select };
}

/** Countries left in the import (the review headline). */
export function importCount(d: Draft) {
  return d.found.reduce((n, a) => n + a.countries.filter((c) => !d.off.includes(`${a.key}:${c.code}`)).length, 0);
}
