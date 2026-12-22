/**
 * Graph colours. Never the app's own colours (primary, secondary, accent) and never red, yellow or green: those mean
 * status. The values are in index.css (--viz-*): Settings › Accessibility measures them for contrast and colour blindness,
 * and can swap one for a safer version in this browser.
 */
export const VIZ = {
  violet: "var(--viz-violet)",
  teal: "var(--viz-teal)",
  orange: "var(--viz-orange)",
  magenta: "var(--viz-magenta)",
  azure: "var(--viz-azure)",
  sienna: "var(--viz-sienna)",
  amethyst: "var(--viz-amethyst)",
  ocean: "var(--viz-ocean)",
  deepTeal: "var(--viz-deep-teal)",
  sky: "var(--viz-sky)",
  orchid: "var(--viz-orchid)",
  copper: "var(--viz-copper)",
  slate: "var(--viz-slate)",
} as const;

/** One hue, light to dark, for magnitude (ages, buckets). */
export const VIZ_SEQUENTIAL = ["#CFC3EF", "#A994E0", "#8668CF", "#6D4BC3", "#4A2F91"] as const;

/** One colour per metric, used by every chart, picker dot and legend in the app; a metric keeps its colour everywhere. */
export const METRIC_COLORS = {
  // Advertising
  adSpend: VIZ.violet,
  adSales: VIZ.teal,
  roas: VIZ.orange,
  impressions: VIZ.ocean,
  clicks: VIZ.azure,
  ctr: VIZ.amethyst,
  cpc: VIZ.sienna,
  acos: VIZ.magenta,
  orders: VIZ.deepTeal,
  units: VIZ.sky,
  cvr: VIZ.orchid,
  aov: VIZ.copper,
  // Profitability
  gmv: VIZ.violet,
  authSales: VIZ.teal,
  netProfit: VIZ.azure,
  adCost: VIZ.orange,
  cogs: VIZ.amethyst,
  estPayout: VIZ.ocean,
  returns: VIZ.magenta,
  cancelled: VIZ.sienna,
} as const;

export type ColoredMetric = keyof typeof METRIC_COLORS;

/** For series that are not a named metric (brands, products, tiers): pick in this order. */
export const SERIES_COLORS = [VIZ.violet, VIZ.teal, VIZ.orange, VIZ.magenta, VIZ.azure, VIZ.sienna, VIZ.amethyst, VIZ.ocean] as const;

/** The most series a chart shows at once; metric pickers cap at this. */
export const MAX_CHART_SERIES = 4;
