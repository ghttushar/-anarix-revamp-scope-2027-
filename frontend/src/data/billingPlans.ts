/**
 * Settings › Billing: the two plans you pay for.
 *  - App plan: one tiered plan (Starter, Growth, Pro), monthly or yearly, plus Enterprise (custom, talk to us).
 *  - AI plan: Ann credits. Every App plan includes a base allowance; Ann Plus adds a monthly credit tier picked from
 *    a dropdown (Lovable-style), and one-time top-ups cover a busy month.
 * Prices are placeholders. Confirm with finance before shipping live.
 */

export type Cycle = "monthly" | "yearly";
export type AppTierId = "starter" | "growth" | "pro";

export interface AppTier {
  id: AppTierId;
  name: string;
  tagline: string;
  /** Price per month when billed monthly. */
  monthly: number;
  /** Price per month when billed yearly (2 months free). */
  yearly: number;
  features: string[];
  popular?: boolean;
}

/** Yearly is two months free: 10 months' price over 12. */
const yearlyOf = (m: number) => Math.round((m * 10) / 12);

export const APP_TIERS: AppTier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For brands getting their marketplace numbers in one place.",
    monthly: 199,
    yearly: yearlyOf(199),
    features: ["1 marketplace account", "Up to $25K monthly ad spend", "Glance, Signals and Profitability", "Campaign Manager", "3 team members", "Email support"],
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "For growing brands running ads and automations every day.",
    monthly: 499,
    yearly: yearlyOf(499),
    popular: true,
    features: ["Up to 5 marketplace accounts", "Up to $250K monthly ad spend", "Everything in Starter", "Automations, Day Parting and Campaign Creator", "10 team members", "Priority support"],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For scaling brands and agencies with many stores.",
    monthly: 999,
    yearly: yearlyOf(999),
    features: ["Unlimited marketplace accounts", "Up to $1M monthly ad spend", "Everything in Growth", "Business Intelligence and COGS", "Unlimited team members", "Dedicated success manager"],
  },
];

export const ENTERPRISE = {
  name: "Enterprise",
  tagline: "Custom limits, security reviews, SSO and a team that knows your business.",
  features: ["Custom ad spend and account limits", "SSO and audit logs", "Custom contracts and invoicing", "Onboarding and strategy sessions"],
};

export const tierById = (id: AppTierId) => APP_TIERS.find((t) => t.id === id)!;
export const tierIndex = (id: AppTierId) => APP_TIERS.findIndex((t) => t.id === id);
export const priceOf = (id: AppTierId, cycle: Cycle) => (cycle === "yearly" ? tierById(id).yearly : tierById(id).monthly);
/** What a year costs on this tier and cycle. */
export const yearCost = (monthlyPrice: number) => monthlyPrice * 12;

/** Credits every App plan includes each month, before any AI plan. */
export const INCLUDED_CREDITS = 100;

/** Ann Plus: the monthly credit tiers on the AI plan's dropdown, with their monthly-billed price. */
export const AI_TIERS: { credits: number; monthly: number }[] = [
  { credits: 250, monthly: 25 },
  { credits: 500, monthly: 49 },
  { credits: 1000, monthly: 95 },
  { credits: 2500, monthly: 229 },
  { credits: 5000, monthly: 449 },
];

export const aiPriceOf = (credits: number | null, cycle: Cycle) => {
  if (!credits) return 0;
  const t = AI_TIERS.find((a) => a.credits === credits);
  if (!t) return 0;
  return cycle === "yearly" ? yearlyOf(t.monthly) : t.monthly;
};

export const AI_FEATURES = [
  "Ann in every page, chat and Signals",
  "Unused monthly credits roll over for a month",
  "Top up any time; top-up credits last 12 months",
  "Auto top-up with a monthly cap",
];

/** One-time top-ups. Dearer per credit than Ann Plus, so the plan stays the better deal for steady use. */
export const TOP_UPS: { credits: number; price: number }[] = [
  { credits: 100, price: 12 },
  { credits: 500, price: 55 },
  { credits: 1000, price: 100 },
];

/** What a credit buys, roughly: shown beside the meter. */
export const CREDIT_COSTS = [
  { label: "Ann chat answer", credits: 1 },
  { label: "Signals action", credits: 2 },
  { label: "Brief or report", credits: 3 },
  { label: "Automation or campaign built by Ann", credits: 5 },
];

/** The usage chart's series: what credits were spent on. */
export const CREDIT_FEATURES = ["Ann chat", "Signals", "Briefs & reports", "Automations & campaigns"] as const;
export type CreditFeature = (typeof CREDIT_FEATURES)[number];

export const money = (n: number, cents = false) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
