/**
 * Graph colours. Never the app's own colours (primary, secondary, accent) and never red, yellow or green: those mean
 * status. Solid hues only, checked for colour-blind separation (dataviz validate_palette, light and dark surfaces).
 */
export const VIZ = {
  violet: "#6D4BC3",
  teal: "#0D9494",
  orange: "#DD6B2C",
  magenta: "#B83B7E",
  azure: "#2B8CC4",
  sienna: "#A0522D",
  amethyst: "#8E5CD9",
  ocean: "#0B7FA8",
  deepTeal: "#0E6B6B",
  sky: "#4FA3D1",
  orchid: "#A34FA8",
  copper: "#C4783F",
  slate: "#5E6B7A",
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
