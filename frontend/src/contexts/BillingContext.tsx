import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { mockInvoices, type Invoice, type InvoiceLine } from "@/data/mockInvoices";
import {
  AI_TIERS, CREDIT_FEATURES, INCLUDED_CREDITS, TOP_UPS, aiPriceOf, priceOf, tierById, tierIndex,
  type AppTierId, type CreditFeature, type Cycle,
} from "@/data/billingPlans";

/**
 * Mock billing for Settings › Billing: the subscription (App plan + AI plan), Ann credits, cards, billing details
 * and invoices, kept in localStorage. Every money action goes through here so Overview, Plans, Usage, Invoices and
 * the cancel funnel always agree. Nothing is charged.
 */

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();
const addDays = (isoDate: string, days: number) => iso(new Date(isoDate).getTime() + days * DAY);
const addMonths = (isoDate: string, months: number) => {
  const d = new Date(isoDate);
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
};
export const fmtDate = (isoDate: string) => new Date(isoDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export type PlanKind = "app" | "ai";

/** A change waiting for the end of the period. */
export type Scheduled =
  | { kind: "cancel"; reason?: string }
  | { kind: "downgrade"; toTier?: AppTierId; toCredits?: number | null }
  | { kind: "pause"; months: number };

export interface Card {
  id: string;
  brand: "Visa" | "Mastercard" | "Amex";
  last4: string;
  exp: string; // MM/YY
  name: string;
  isDefault: boolean;
}

export interface BillingDetails {
  company: string;
  email: string;
  ccEmails: string;
  address1: string;
  city: string;
  region: string;
  postal: string;
  country: string;
  taxId: string;
}

export interface CreditEvent {
  id: string;
  date: string;
  kind: "grant" | "topup" | "usage" | "expiry" | "rollover";
  label: string;
  credits: number; // + added, − used / expired
}

export interface UsageDay {
  date: string;
  byFeature: Record<CreditFeature, number>;
}

export interface Subscription {
  appTier: AppTierId;
  appCycle: Cycle;
  appPeriodStart: string;
  appRenewsOn: string;
  /** Ann Plus credits per month; null = only the credits included with the App plan. */
  aiCredits: number | null;
  aiCycle: Cycle;
  aiRenewsOn: string;
  /** The App plan is paused until this date (no charges, data kept). */
  pausedUntil?: string;
  appScheduled?: Scheduled;
  aiScheduled?: Scheduled;
}

export interface Credits {
  monthly: { left: number; total: number; resetsOn: string };
  rollover: { left: number; expiresOn: string };
  topup: { left: number; expiresOn: string };
}

export interface AutoTopUp {
  enabled: boolean;
  /** Buy when the balance falls to this many credits. */
  threshold: number;
  /** Which pack to buy. */
  pack: number;
  /** Most to spend on auto top-ups in a month. */
  monthlyCap: number;
}

export interface ChangeTarget {
  appTier?: AppTierId;
  appCycle?: Cycle;
  aiCredits?: number | null;
  aiCycle?: Cycle;
}

export interface ChangePreview {
  /** Charged now (prorated difference). */
  today: number;
  /** Per-month price afterwards. */
  thenMonthly: number;
  /** When the next full charge happens. */
  nextOn: string;
  /** Billed as one charge for the next period. */
  nextCharge: number;
  lines: InvoiceLine[];
  /** True when the change lowers what you pay (it waits for the period end). */
  isDowngrade: boolean;
}

interface State {
  sub: Subscription;
  credits: Credits;
  autoTopUp: AutoTopUp;
  cards: Card[];
  details: BillingDetails;
  invoices: Invoice[];
  history: CreditEvent[];
  /** Offers accepted and cancellations started, for the funnel numbers. */
  funnel: { started: number; saved: number; cancelled: number };
}

const STORAGE_KEY = "anarix_billing_v1";

function seedUsage(days = 30): UsageDay[] {
  const out: UsageDay[] = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i--) {
    const t = now - i * DAY;
    const dow = new Date(t).getDay();
    const weekday = dow !== 0 && dow !== 6 ? 1 : 0.45;
    const wave = 1 + 0.35 * Math.sin(i / 3.1);
    const r = (k: number) => Math.max(0, Math.round(k * weekday * wave + ((i * 7 + k) % 4) - 1));
    out.push({ date: iso(t), byFeature: { "Ann chat": r(6), Signals: r(4), "Briefs & reports": r(3), "Automations & campaigns": r(2) } });
  }
  return out;
}

function seed(): State {
  const now = Date.now();
  const appPeriodStart = iso(now - 335 * DAY);
  const aiRenewsOn = iso(now + 25 * DAY);
  return {
    sub: {
      appTier: "growth",
      appCycle: "yearly",
      appPeriodStart,
      appRenewsOn: iso(now + 30 * DAY),
      aiCredits: 500,
      aiCycle: "monthly",
      aiRenewsOn,
    },
    credits: {
      monthly: { left: 312, total: 500 + INCLUDED_CREDITS, resetsOn: aiRenewsOn },
      rollover: { left: 80, expiresOn: aiRenewsOn },
      topup: { left: 140, expiresOn: iso(now + 343 * DAY) },
    },
    autoTopUp: { enabled: false, threshold: 50, pack: 500, monthlyCap: 110 },
    cards: [
      { id: "card_visa", brand: "Visa", last4: "4242", exp: "12/27", name: "Jane Doe", isDefault: true },
      { id: "card_mc", brand: "Mastercard", last4: "5454", exp: "01/27", name: "Jane Doe", isDefault: false },
    ],
    details: {
      company: "Acme Nutrition Inc.",
      email: "billing@acmenutrition.com",
      ccEmails: "finance@acmenutrition.com",
      address1: "500 Market Street, Suite 12",
      city: "San Francisco",
      region: "CA",
      postal: "94105",
      country: "United States",
      taxId: "",
    },
    invoices: mockInvoices,
    history: [
      { id: "h1", date: iso(now - 5 * DAY), kind: "grant", label: "Ann Plus 500 + 100 included", credits: 600 },
      { id: "h2", date: iso(now - 5 * DAY), kind: "rollover", label: "Rolled over from last month", credits: 80 },
      { id: "h3", date: iso(now - 5 * DAY), kind: "expiry", label: "Rollover from two months ago expired", credits: -34 },
      { id: "h4", date: iso(now - 22 * DAY), kind: "topup", label: "Top-up · 500 credits", credits: 500 },
      { id: "h5", date: iso(now - 1 * DAY), kind: "usage", label: "Used this week", credits: -96 },
      { id: "h6", date: iso(now - 8 * DAY), kind: "usage", label: "Used the week before", credits: -118 },
    ],
    funnel: { started: 0, saved: 0, cancelled: 0 },
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...seed(), ...(JSON.parse(raw) as State) };
  } catch { /* storage unavailable */ }
  return seed();
}

const newId = (p: string) => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const invoiceNo = () => `ANX-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
const cardLabel = (c?: Card) => (c ? `${c.brand} •••• ${c.last4}` : undefined);

/** Months between now and a date, as a fraction (proration). */
const fractionLeft = (start: string, end: string) => {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  return Math.min(1, Math.max(0, (e - Date.now()) / Math.max(1, e - s)));
};

export type DevBillingState = "normal" | "past_due" | "low_credits" | "monthly" | "cancel_scheduled";

interface BillingContextType extends State {
  usage: UsageDay[];
  /** Credits you can spend right now. */
  balance: number;
  defaultCard?: Card;
  appMonthly: number;
  aiMonthly: number;
  pastDue: boolean;
  previewChange: (t: ChangeTarget) => ChangePreview;
  changePlan: (t: ChangeTarget, cardId?: string, extra?: InvoiceLine) => Invoice | null;
  scheduleDowngrade: (plan: PlanKind, t: ChangeTarget) => void;
  undoScheduled: (plan: PlanKind) => void;
  pausePlan: (months: number) => void;
  cancelAtPeriodEnd: (plan: PlanKind, reason?: string) => void;
  buyCredits: (credits: number, cardId?: string) => Invoice;
  setAutoTopUp: (a: AutoTopUp) => void;
  addCard: (c: Omit<Card, "id" | "isDefault">, makeDefault?: boolean) => Card;
  setDefaultCard: (id: string) => void;
  removeCard: (id: string) => boolean;
  saveDetails: (d: BillingDetails) => void;
  payInvoice: (id: string, cardId?: string) => void;
  noteFunnel: (k: keyof State["funnel"]) => void;
  setDevState: (s: DevBillingState) => void;
  devState: DevBillingState;
}

const BillingContext = createContext<BillingContextType | null>(null);

export function BillingProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load);
  const [usage] = useState<UsageDay[]>(() => seedUsage());
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
  }, [state]);

  const { sub, credits, cards, invoices } = state;
  const defaultCard = cards.find((c) => c.isDefault) ?? cards[0];
  const balance = credits.monthly.left + credits.rollover.left + credits.topup.left;
  const appMonthly = priceOf(sub.appTier, sub.appCycle);
  const aiMonthly = aiPriceOf(sub.aiCredits, sub.aiCycle);
  const pastDue = invoices.some((i) => i.status === "failed");

  const previewChange = useCallback((t: ChangeTarget): ChangePreview => {
    const lines: InvoiceLine[] = [];
    let today = 0;
    let thenMonthly = appMonthly + aiMonthly;
    let nextOn = sub.appRenewsOn;
    let nextCharge = 0;
    let isDowngrade = false;

    if (t.appTier || t.appCycle) {
      const tier = t.appTier ?? sub.appTier;
      const cycle = t.appCycle ?? sub.appCycle;
      const newMonthly = priceOf(tier, cycle);
      const cycleChange = cycle !== sub.appCycle;
      isDowngrade = tierIndex(tier) < tierIndex(sub.appTier) || (cycle === "monthly" && sub.appCycle === "yearly" && tierIndex(tier) <= tierIndex(sub.appTier));
      const months = sub.appCycle === "yearly" ? 12 : 1;
      const unused = appMonthly * months * fractionLeft(sub.appPeriodStart, sub.appRenewsOn);
      if (isDowngrade) {
        nextOn = sub.appRenewsOn;
      } else if (cycleChange) {
        // a new period starts today: the full new period, less what's left of the old one
        const full = newMonthly * (cycle === "yearly" ? 12 : 1);
        today = Math.max(0, full - unused);
        nextOn = cycle === "yearly" ? addMonths(new Date().toISOString(), 12) : addMonths(new Date().toISOString(), 1);
        lines.push({ label: `App plan · ${tierById(tier).name}, billed ${cycle}`, period: cycle === "yearly" ? "12 months" : "1 month", amount: full });
        if (unused > 0) lines.push({ label: `Unused time on ${tierById(sub.appTier).name}`, amount: -Math.round(unused * 100) / 100 });
      } else {
        const newPeriod = newMonthly * months * fractionLeft(sub.appPeriodStart, sub.appRenewsOn);
        today = Math.max(0, newPeriod - unused);
        lines.push({ label: `App plan · ${tierById(tier).name} for the rest of this period`, amount: Math.round(newPeriod * 100) / 100 });
        lines.push({ label: `Unused time on ${tierById(sub.appTier).name}`, amount: -Math.round(unused * 100) / 100 });
      }
      thenMonthly = newMonthly + aiMonthly;
      nextCharge = newMonthly * (cycle === "yearly" ? 12 : 1);
    }

    if (t.aiCredits !== undefined || t.aiCycle) {
      const creditsTo = t.aiCredits !== undefined ? t.aiCredits : sub.aiCredits;
      const cycle = t.aiCycle ?? sub.aiCycle;
      const newMonthly = aiPriceOf(creditsTo, cycle);
      const lower = (creditsTo ?? 0) < (sub.aiCredits ?? 0) || (cycle === "monthly" && sub.aiCycle === "yearly");
      isDowngrade = isDowngrade || lower;
      if (!lower) {
        const months = sub.aiCycle === "yearly" ? 12 : 1;
        const start = sub.aiCycle === "yearly" ? addMonths(sub.aiRenewsOn, -12) : addMonths(sub.aiRenewsOn, -1);
        const unused = aiMonthly * months * fractionLeft(start, sub.aiRenewsOn);
        if (cycle !== sub.aiCycle || !sub.aiCredits) {
          const full = newMonthly * (cycle === "yearly" ? 12 : 1);
          today += Math.max(0, full - unused);
          lines.push({ label: `Ann Plus · ${creditsTo?.toLocaleString()} credits / month, billed ${cycle}`, period: cycle === "yearly" ? "12 months" : "1 month", amount: full });
          if (unused > 0) lines.push({ label: "Unused time on your current AI plan", amount: -Math.round(unused * 100) / 100 });
          nextOn = cycle === "yearly" ? addMonths(new Date().toISOString(), 12) : addMonths(new Date().toISOString(), 1);
        } else {
          const newPeriod = newMonthly * months * fractionLeft(start, sub.aiRenewsOn);
          today += Math.max(0, newPeriod - unused);
          lines.push({ label: `Ann Plus · ${creditsTo?.toLocaleString()} credits for the rest of this period`, amount: Math.round(newPeriod * 100) / 100 });
          lines.push({ label: "Unused time on your current AI plan", amount: -Math.round(unused * 100) / 100 });
          nextOn = sub.aiRenewsOn;
        }
      } else {
        nextOn = sub.aiRenewsOn;
      }
      thenMonthly = (t.appTier || t.appCycle ? thenMonthly - aiMonthly : appMonthly) + newMonthly;
      nextCharge = newMonthly * (cycle === "yearly" ? 12 : 1);
    }

    return { today: Math.round(today * 100) / 100, thenMonthly, nextOn, nextCharge, lines, isDowngrade };
  }, [sub, appMonthly, aiMonthly]);

  const pushInvoice = (s: State, plan: string, lines: InvoiceLine[], cardId?: string, status: Invoice["status"] = "paid"): [State, Invoice] => {
    const amount = Math.round(lines.reduce((a, l) => a + l.amount, 0) * 100) / 100;
    const card = s.cards.find((c) => c.id === cardId) ?? s.cards.find((c) => c.isDefault);
    const inv: Invoice = { id: newId("inv"), number: invoiceNo(), date: new Date().toISOString(), plan, amount: Math.max(0, amount), status, lines, paidWith: cardLabel(card) };
    return [{ ...s, invoices: [inv, ...s.invoices] }, inv];
  };

  const changePlan = useCallback((t: ChangeTarget, cardId?: string, extra?: InvoiceLine) => {
    const p = previewChange(t);
    const s = state;
    {
      const nowIso = new Date().toISOString();
      const next: Subscription = { ...s.sub };
      if (t.appTier || t.appCycle) {
        const cycleChange = (t.appCycle ?? s.sub.appCycle) !== s.sub.appCycle;
        next.appTier = t.appTier ?? s.sub.appTier;
        next.appCycle = t.appCycle ?? s.sub.appCycle;
        if (cycleChange) { next.appPeriodStart = nowIso; next.appRenewsOn = p.nextOn; }
        next.appScheduled = undefined;
        next.pausedUntil = undefined;
      }
      let creditsState = s.credits;
      if (t.aiCredits !== undefined || t.aiCycle) {
        const before = s.sub.aiCredits ?? 0;
        next.aiCredits = t.aiCredits !== undefined ? t.aiCredits : s.sub.aiCredits;
        next.aiCycle = t.aiCycle ?? s.sub.aiCycle;
        if ((t.aiCycle && t.aiCycle !== s.sub.aiCycle) || !s.sub.aiCredits) next.aiRenewsOn = p.nextOn;
        next.aiScheduled = undefined;
        // more credits land straight away
        const added = Math.max(0, (next.aiCredits ?? 0) - before);
        creditsState = { ...s.credits, monthly: { ...s.credits.monthly, left: s.credits.monthly.left + added, total: (next.aiCredits ?? 0) + INCLUDED_CREDITS, resetsOn: next.aiRenewsOn } };
      }
      const label = t.appTier || t.appCycle
        ? `App ${tierById(next.appTier).name} · ${next.appCycle === "yearly" ? "Yearly" : "Monthly"}`
        : `Ann Plus ${next.aiCredits?.toLocaleString()} · ${next.aiCycle === "yearly" ? "Yearly" : "Monthly"}`;
      const [withInv, inv] = pushInvoice({ ...s, sub: next, credits: creditsState }, label, [...(p.lines.length ? p.lines : [{ label, amount: p.today }]), ...(extra ? [extra] : [])], cardId);
      setState(withInv);
      return inv;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewChange, state]);

  const scheduleDowngrade = useCallback((plan: PlanKind, t: ChangeTarget) => {
    setState((s) => ({
      ...s,
      sub: plan === "app"
        ? { ...s.sub, appScheduled: { kind: "downgrade", toTier: t.appTier } }
        : { ...s.sub, aiScheduled: { kind: "downgrade", toCredits: t.aiCredits ?? null } },
    }));
  }, []);

  const undoScheduled = useCallback((plan: PlanKind) => {
    setState((s) => ({ ...s, sub: plan === "app" ? { ...s.sub, appScheduled: undefined, pausedUntil: undefined } : { ...s.sub, aiScheduled: undefined } }));
  }, []);

  const pausePlan = useCallback((months: number) => {
    setState((s) => ({ ...s, sub: { ...s.sub, appScheduled: { kind: "pause", months }, pausedUntil: addMonths(s.sub.appRenewsOn, months) } }));
  }, []);

  const cancelAtPeriodEnd = useCallback((plan: PlanKind, reason?: string) => {
    setState((s) => ({
      ...s,
      sub: plan === "app" ? { ...s.sub, appScheduled: { kind: "cancel", reason }, pausedUntil: undefined } : { ...s.sub, aiScheduled: { kind: "cancel", reason } },
      funnel: { ...s.funnel, cancelled: s.funnel.cancelled + 1 },
    }));
  }, []);

  const buyCredits = useCallback((n: number, cardId?: string) => {
    const pack = TOP_UPS.find((p) => p.credits === n) ?? { credits: n, price: n * 0.12 };
    const s = state;
    const withCredits: State = {
      ...s,
      credits: { ...s.credits, topup: { left: s.credits.topup.left + pack.credits, expiresOn: addDays(new Date().toISOString(), 365) } },
      history: [{ id: newId("h"), date: new Date().toISOString(), kind: "topup", label: `Top-up · ${pack.credits.toLocaleString()} credits`, credits: pack.credits }, ...s.history],
    };
    const [next, inv] = pushInvoice(withCredits, `Credit top-up · ${pack.credits.toLocaleString()}`, [{ label: `Ann credits top-up · ${pack.credits.toLocaleString()} credits`, period: "One-time", amount: pack.price }], cardId);
    setState(next);
    return inv;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const setAutoTopUp = useCallback((a: AutoTopUp) => setState((s) => ({ ...s, autoTopUp: a })), []);

  const addCard = useCallback((c: Omit<Card, "id" | "isDefault">, makeDefault = false) => {
    const card: Card = { ...c, id: newId("card"), isDefault: false };
    setState((s) => {
      const isFirst = s.cards.length === 0;
      const list = s.cards.map((x) => (makeDefault || isFirst ? { ...x, isDefault: false } : x));
      return { ...s, cards: [...list, { ...card, isDefault: makeDefault || isFirst }] };
    });
    return card;
  }, []);

  const setDefaultCard = useCallback((id: string) => setState((s) => ({ ...s, cards: s.cards.map((c) => ({ ...c, isDefault: c.id === id })) })), []);

  /** The only card can't be removed while a plan is paid for; the default can't be removed until another is default. */
  const removeCard = useCallback((id: string) => {
    const card = state.cards.find((c) => c.id === id);
    if (!card || card.isDefault) return false;
    setState((s) => ({ ...s, cards: s.cards.filter((c) => c.id !== id) }));
    return true;
  }, [state.cards]);

  const saveDetails = useCallback((d: BillingDetails) => setState((s) => ({ ...s, details: d })), []);

  const payInvoice = useCallback((id: string, cardId?: string) => {
    setState((s) => {
      const card = s.cards.find((c) => c.id === cardId) ?? s.cards.find((c) => c.isDefault);
      return { ...s, invoices: s.invoices.map((i) => (i.id === id ? { ...i, status: "paid", paidWith: cardLabel(card), date: i.date } : i)) };
    });
  }, []);

  const noteFunnel = useCallback((k: keyof State["funnel"]) => setState((s) => ({ ...s, funnel: { ...s.funnel, [k]: s.funnel[k] + 1 } })), []);

  // Developer previews (Preferences › Developer): put billing in a state to see its screens.
  const [devState, setDev] = useState<DevBillingState>(() => {
    try { return (localStorage.getItem(`${STORAGE_KEY}_dev`) as DevBillingState) || "normal"; } catch { return "normal"; }
  });
  const setDevState = useCallback((d: DevBillingState) => {
    setDev(d);
    try { localStorage.setItem(`${STORAGE_KEY}_dev`, d); } catch { /* storage unavailable */ }
    const base = seed();
    if (d === "normal") return setState(base);
    if (d === "past_due") {
      const lines = [{ label: "Ann Plus · 500 credits / month", period: "Monthly", amount: 49 }];
      return setState({ ...base, invoices: [{ id: "inv_failed", number: "ANX-2026-0120", date: new Date().toISOString(), plan: "Ann Plus 500 · Monthly", amount: 49, status: "failed", lines, paidWith: "Mastercard •••• 5454" }, ...base.invoices] });
    }
    if (d === "low_credits") return setState({ ...base, credits: { ...base.credits, monthly: { ...base.credits.monthly, left: 38 }, rollover: { ...base.credits.rollover, left: 0 }, topup: { ...base.credits.topup, left: 12 } } });
    if (d === "monthly") return setState({ ...base, sub: { ...base.sub, appCycle: "monthly", appPeriodStart: iso(Date.now() - 15 * DAY), appRenewsOn: iso(Date.now() + 15 * DAY) } });
    if (d === "cancel_scheduled") return setState({ ...base, sub: { ...base.sub, appScheduled: { kind: "cancel", reason: "price" } } });
  }, []);

  const value = useMemo<BillingContextType>(() => ({
    ...state, usage, balance, defaultCard, appMonthly, aiMonthly, pastDue,
    previewChange, changePlan, scheduleDowngrade, undoScheduled, pausePlan, cancelAtPeriodEnd, buyCredits, setAutoTopUp,
    addCard, setDefaultCard, removeCard, saveDetails, payInvoice, noteFunnel, setDevState, devState,
  }), [state, usage, balance, defaultCard, appMonthly, aiMonthly, pastDue, previewChange, changePlan, scheduleDowngrade, undoScheduled, pausePlan, cancelAtPeriodEnd, buyCredits, setAutoTopUp, addCard, setDefaultCard, removeCard, saveDetails, payInvoice, noteFunnel, setDevState, devState]);

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

export function useBilling() {
  const ctx = useContext(BillingContext);
  if (!ctx) throw new Error("useBilling must be used within BillingProvider");
  return ctx;
}

/** "Expires soon": within two months. */
export const cardExpiringSoon = (exp: string) => {
  const [mm, yy] = exp.split("/").map(Number);
  if (!mm || !yy) return false;
  const end = new Date(2000 + yy, mm, 0).getTime();
  return end - Date.now() < 62 * DAY;
};

export { AI_TIERS, CREDIT_FEATURES };
