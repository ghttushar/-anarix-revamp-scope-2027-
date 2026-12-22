import type { Content } from "./contrast";

/**
 * The colour pairs this app really puts together. test/colourMode.test.ts checks each one in every colour mode, light and
 * dark. Add a pair here when a new component puts two colours side by side.
 */
export type Area = "kpi" | "charts" | "status" | "tables" | "controls";

/** The graph palette (lib/constants/metrics.ts VIZ). */
export const VIZ_TOKENS = ["violet", "teal", "orange", "magenta", "azure", "sienna", "amethyst", "ocean", "deep-teal", "sky", "orchid", "copper", "slate"].map((k) => `viz-${k}`);

export interface ContrastRule {
  id: string;
  area: Area;
  what: string;
  fg: string;
  bg: string;
  content: Content;
}
const rule = (area: Area, what: string, fg: string, bg: string, content: Content = "text"): ContrastRule => ({ id: `${fg}/${bg}/${content}`, area, what, fg, bg, content });

export const CONTRAST_RULES: ContrastRule[] = [
  rule("kpi", "KPI figure", "foreground", "card"),
  rule("kpi", "Increase, profit", "success", "card"),
  rule("kpi", "Decrease, loss", "destructive", "card"),
  rule("kpi", "KPI name, compared value", "muted-foreground", "card"),
  ...VIZ_TOKENS.map((t) => rule("charts", `Series ${t}`, t, "card", "graphic")),
  rule("charts", "Axis labels", "text-faint", "card"),
  rule("status", "Success pill (Live, Completed)", "success", "success-tint"),
  rule("status", "Warning pill (Out of budget, Pending)", "warning", "warning-tint"),
  rule("status", "Error pill (Failed)", "destructive", "destructive-tint"),
  rule("status", "Scheduled pill", "primary-text", "primary-tint"),
  rule("status", "Neutral pill (Paused, Cancelled)", "muted-foreground", "muted"),
  rule("status", "Warning mark label", "warning", "card"),
  rule("status", "Warning icon", "warning-graphic", "card", "graphic"),
  rule("tables", "Cell in a selected row", "foreground", "selected"),
  rule("tables", "Cell in a hovered row", "foreground", "hover"),
  rule("tables", "Increase in a selected row", "success", "selected"),
  rule("tables", "Decrease in a selected row", "destructive", "selected"),
  rule("tables", "Quiet text in a selected row", "muted-foreground", "selected"),
  rule("tables", "Column head", "foreground", "table-head"),
  rule("tables", "Link", "primary-text", "card"),
  rule("controls", "Primary button label", "primary-foreground", "primary"),
  rule("controls", "Primary button against the card", "primary", "card", "graphic"),
  rule("controls", "Delete button label", "destructive-foreground", "destructive"),
  rule("controls", "Field outline", "input", "card", "graphic"),
  rule("controls", "Focus ring", "ring", "card", "graphic"),
];

export interface VisionRule {
  id: string;
  area: Area;
  what: string;
  a: string;
  b: string;
  /** What else tells them apart, for people who can't use the colour. Null: colour is all there is. */
  cue: string | null;
}
const pair = (area: Area, what: string, a: string, b: string, cue: string | null): VisionRule => ({ id: `${what}:${a}/${b}`, area, what, a, b, cue });

/** Series drawn together, in the charts as they open. */
export const CHART_SETS: { what: string; tokens: string[] }[] = [
  { what: "Profitability trend", tokens: ["viz-violet", "viz-teal", "viz-azure", "viz-orange"] },
  { what: "Campaign performance", tokens: ["viz-violet", "viz-teal", "viz-orange", "viz-magenta"] },
  { what: "ROAS, ACOS and CTR", tokens: ["viz-orange", "viz-magenta", "viz-amethyst", "viz-orchid"] },
];
const chartPairs = CHART_SETS.flatMap(({ what, tokens }) =>
  tokens.flatMap((a, i) => tokens.slice(i + 1).map((b): VisionRule => pair("charts", what, a, b, "Pattern or marker"))),
).filter((r, i, all) => all.findIndex((x) => x.a === r.a && x.b === r.b) === i);

export const VISION_RULES: VisionRule[] = [
  pair("kpi", "Increase and decrease", "success", "destructive", "+ or − sign"),
  pair("kpi", "Increase and quiet text", "success", "muted-foreground", "+ or − sign"),
  ...chartPairs,
  pair("status", "Success and Warning", "success", "warning", "Text label"),
  pair("status", "Error and Warning", "destructive", "warning", "Text label"),
  pair("status", "Success and Paused", "success", "muted-foreground", "Text label"),
  pair("status", "Scheduled and Paused", "primary-text", "muted-foreground", "Text label"),
  pair("tables", "Selected and plain row", "selected", "card", "Checkbox"),
  pair("tables", "Selected and hovered row", "selected", "hover", "Checkbox"),
  pair("tables", "Good and bad cell fill", "success-tint", "destructive-tint", "Figure in the cell"),
];
