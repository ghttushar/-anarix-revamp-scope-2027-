/**
 * The Profitability design language, app-wide: every metric belongs to a mood, shown as small marks only
 * (a 2px line on its column head, a dot, a side bar). Moods live in styles/profit-kit.css.
 *   plum   — refunds, returns, cancellations, ACOS, failures (what leaks)
 *   teal   — profit, margin, ROAS, ROI (what's kept)
 *   peach  — spend, cost, COGS, fees, CPC, budgets, bids (what goes out)
 *   lilac  — sales, GMV, revenue, payout, share of voice (what comes in)
 *   sky    — impressions, clicks, CTR, orders, units, conversions (volume)
 */
const RULES: [RegExp, string][] = [
  [/refund|return|cancel|acos|fail/i, "pf-tone-plum"],
  [/profit|margin|roas|\broi\b/i, "pf-tone-teal"],
  [/spend|cost|cogs|fee|cpc|budget|commission|\bbids?\b(?! auto)/i, "pf-tone-peach"],
  [/sales|gmv|revenue|payout|\bsov\b|share of voice/i, "pf-tone-lilac"],
  [/impression|click|ctr|order|units?\b|conversion|cvr|\bviews\b|stock/i, "pf-tone-sky"],
];

export function metricTone(label: unknown): string | null {
  if (typeof label !== "string") return null;
  for (const [re, tone] of RULES) if (re.test(label)) return tone;
  return null;
}

/** Classes for a metric column's head: its mood (the 2px mood line was dropped; heads are plain now). */
export const metricHeadClass = (label: unknown) => {
  const t = metricTone(label);
  return t ? `${t} pf-head` : "";
};
