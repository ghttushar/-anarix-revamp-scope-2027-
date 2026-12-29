import { Fragment } from "react";
import { AanMark } from "@/components/branding/AanMark";
import { AnarixLogo } from "@/components/branding/AnarixLogo";
import { AnarixMark } from "@/components/branding/AnarixMark";
import { Group, Specimen } from "@/components/design-system/Specimen";
import { useThemeTokens, type Resolved, type Token } from "@/components/design-system/ThemeTokens";
import { AnxCalendarSolid, IconGallery } from "@/components/icons";
import { BrandBadge, ShopifyIcon, TikTokIcon } from "@/components/layout/MarketplaceMark";
import { NotchFrame } from "@/components/kit/NotchFrame";
import { tierColor } from "@/components/profitability/scatterCluster";
import { METRIC_COLORS, VIZ, VIZ_SEQUENTIAL } from "@/lib/constants/metrics";
import { LUCIDE_IN_APP } from "../lucideInApp";

const v = (name: string) => `hsl(var(--${name}))`;

/* ── Colors ──────────────────────────────────────────────────────────────────────────────────────────────────── */

const COLOR_GROUPS: { title: string; tokens: Token[] }[] = [
  {
    title: "Primary",
    tokens: [
      { name: "Primary", css: v("primary"), use: "Buttons, selection, focus" },
      { name: "Primary hover", css: v("primary-hover"), use: "A primary button under the pointer" },
      { name: "Primary text", css: v("primary-text"), use: "Links and selected labels" },
      { name: "On primary", css: v("primary-foreground"), use: "Text on a primary fill" },
    ],
  },
  {
    title: "Secondary",
    tokens: [
      { name: "Secondary", css: v("selected"), use: "Selected rows and items, wells, tracks" },
      { name: "Secondary hover", css: v("hover"), use: "Menu rows and chips under the pointer" },
      { name: "Secondary line", css: v("secondary-line"), use: "Search and bar control outlines" },
      { name: "Table hover", css: "hsl(var(--row-hover))", on: v("card"), use: "Row hover, table heads and totals" },
      { name: "Secondary ink", css: v("secondary"), use: "Dark fill, used sparingly" },
    ],
  },
  {
    title: "Background and card",
    tokens: [
      { name: "Background", css: v("background"), use: "The page" },
      { name: "Card", css: v("card"), use: "Cards, tables, the nav" },
      { name: "Popover", css: v("popover"), use: "Menus and popovers" },
      { name: "Dialog", css: v("surface"), use: "Dialogs, and panels with a close button" },
      { name: "Field", css: v("field"), use: "Inputs inside a card" },
    ],
  },
  {
    title: "Accent",
    tokens: [
      { name: "Accent", css: v("accent"), use: "Coral: Ann, the logo gem" },
      { name: "Accent soft", css: v("highlight-soft"), use: "Coral background" },
      { name: "Accent text", css: v("highlight-text"), use: "Coral that can be read" },
    ],
  },
  {
    title: "Text",
    tokens: [
      { name: "Strong", css: v("foreground"), use: "Names, values, headings" },
      { name: "Body", css: v("text-body"), use: "Descriptions" },
      { name: "Muted", css: v("muted-foreground"), use: "Labels, column heads" },
      { name: "Faint", css: v("text-faint"), use: "Tertiary detail" },
    ],
  },
  {
    title: "Lines",
    tokens: [
      { name: "Border", css: v("border"), use: "Dividers and card edges" },
      { name: "Table line", css: v("table-line"), use: "Vertical lines in tables" },
      { name: "Strong line", css: v("line-strong"), use: "Outlines that must stand out" },
    ],
  },
  {
    title: "Status",
    tokens: [
      { name: "Success", css: v("success"), use: "Good changes, live" },
      { name: "Success tint", css: v("success-tint"), use: "Success background" },
      { name: "Warning", css: v("warning"), use: "Needs a look" },
      { name: "Warning tint", css: v("warning-tint"), use: "Warning background" },
      { name: "Danger", css: v("destructive"), use: "Bad changes, errors" },
      { name: "Danger tint", css: v("destructive-tint"), use: "Danger background" },
    ],
  },
];
/** What each theme's panel is painted with. */
const PANEL: Token[] = [
  { name: "panel", css: v("card"), use: "" },
  { name: "ink", css: v("foreground"), use: "" },
  { name: "quiet", css: v("muted-foreground"), use: "" },
  { name: "line", css: v("border"), use: "" },
];
const ALL = [...COLOR_GROUPS.flatMap((g) => g.tokens), ...PANEL];

function ThemePanel({ theme, values }: { theme: "light" | "dark"; values: Resolved }) {
  const c = values[theme];
  return (
    <div data-ds-palette={theme} className="min-w-[420px] flex-1 rounded-lg border p-6" style={{ background: c.panel, color: c.ink, borderColor: c.line }}>
      <h4 className="mb-5 font-heading text-sm font-semibold capitalize">{theme}</h4>
      <div className="space-y-6">
        {COLOR_GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-2 text-xs font-medium">{g.title}</p>
            <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
              {g.tokens.map((t) => (
                <Fragment key={t.name}>
                  <span className="h-9 w-11 rounded-md border" style={{ background: c[t.name], borderColor: c.line }} />
                  <span className="min-w-0">
                    <span className="block text-xs">{t.name}</span>
                    <span className="block text-2xs" style={{ color: c.quiet }}>{t.use}</span>
                  </span>
                  <span className="text-xs tabular-nums">{c[t.name]}</span>
                </Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Colors() {
  const values = useThemeTokens(ALL);
  return (
    <Group title="Colors" note="The same names in both themes. Values are read from the app's stylesheet.">
      {values && (
        <div className="flex w-full flex-wrap gap-6">
          <ThemePanel theme="light" values={values} />
          <ThemePanel theme="dark" values={values} />
        </div>
      )}
    </Group>
  );
}

/* ── Data visualization colors ───────────────────────────────────────────────────────────────────────────────── */

const METRIC_LABEL: Record<keyof typeof METRIC_COLORS, string> = {
  adSpend: "Ad Spend", adSales: "Ad Sales", roas: "ROAS", impressions: "Impressions", clicks: "Clicks", ctr: "CTR", cpc: "CPC", acos: "ACOS",
  orders: "Orders", units: "Units", cvr: "CVR", aov: "AOV", gmv: "GMV", authSales: "Auth Sales", netProfit: "Net Profit", adCost: "Ad Cost",
  cogs: "COGS", estPayout: "Est. Payout", returns: "Returns", cancelled: "Cancelled",
};
const VIZ_NAME: Record<keyof typeof VIZ, string> = {
  violet: "Violet", teal: "Teal", orange: "Orange", magenta: "Magenta", azure: "Azure", sienna: "Sienna", amethyst: "Amethyst",
  ocean: "Ocean", deepTeal: "Deep teal", sky: "Sky", orchid: "Orchid", copper: "Copper", slate: "Slate",
};
const VIZ_TOKENS: Token[] = Object.entries(VIZ).map(([key, css]) => ({
  name: VIZ_NAME[key as keyof typeof VIZ],
  css,
  use: Object.entries(METRIC_COLORS).filter(([, c]) => c === css).map(([m]) => METRIC_LABEL[m as keyof typeof METRIC_COLORS]).join(", ") || "Not tied to a metric",
}));
/** Day Parting's heatmap: primary at five strengths over the card (HourlyHeatmap). */
const HEAT_TOKENS: Token[] = [0.08, 0.15, 0.3, 0.5, 0.7].map((a, i) => ({ name: `Step ${i + 1}`, css: `hsl(var(--primary) / ${a})`, on: v("card"), use: `Primary ${Math.round(a * 100)}%` }));
const DATA_TOKENS = [...VIZ_TOKENS, ...HEAT_TOKENS];

function Chip({ color, name, hex, note }: { color: string; name: string; hex?: string; note?: string }) {
  return (
    <div className="w-[136px]">
      <div className="h-12 rounded-md" style={{ background: color }} />
      <p className="mt-1.5 text-xs text-foreground">{name}</p>
      {hex && <p className="text-2xs tabular-nums text-muted-foreground">{hex}</p>}
      {note && <p className="text-2xs text-faint">{note}</p>}
    </div>
  );
}

function DataColors() {
  const values = useThemeTokens(DATA_TOKENS);
  const heat = (theme: "light" | "dark") =>
    values && (
      <Specimen name={`Heatmap steps · ${theme}`} note="Day Parting. Stronger means more.">
        <div className="flex gap-3">
          {HEAT_TOKENS.map((t) => <Chip key={t.name} color={values[theme][t.name]} name={t.name} hex={values[theme][t.name]} note={t.use} />)}
        </div>
      </Specimen>
    );
  return (
    <Group title="Data visualization colors" note="Charts never use the theme's primary or accent, and never red, yellow or green, because those mean status.">
      <Specimen wide name="1. Metric colors" note="A metric keeps its color in every chart. The same in both themes.">
        <div className="flex flex-wrap gap-x-4 gap-y-5">
          {VIZ_TOKENS.map((t) => <Chip key={t.name} color={t.css} name={t.name} hex={values?.light[t.name]} note={t.use} />)}
        </div>
      </Specimen>
      <Specimen wide name="2. Light to dark scale" note="One hue for amounts and ages. The same in both themes.">
        <div className="flex flex-wrap gap-4">
          {VIZ_SEQUENTIAL.map((hex, i) => <Chip key={hex} color={hex} name={i === 0 ? "1 (least)" : i === VIZ_SEQUENTIAL.length - 1 ? `${i + 1} (most)` : String(i + 1)} hex={hex} />)}
        </div>
      </Specimen>
      <div className="flex w-full flex-wrap gap-x-10 gap-y-6">
        <p className="-mb-3 w-full text-2xs font-medium text-muted-foreground">3. Heatmap steps</p>
        {heat("light")}
        {heat("dark")}
      </div>
      <Specimen name="Profit tiers" note="Trends scatter chart: which products lose, sit in the middle, or win.">
        <div className="flex gap-4">
          <Chip color={tierColor.loss} name="Loss" />
          <Chip color={tierColor.mid} name="Middle" />
          <Chip color={tierColor.winner} name="Winner" />
        </div>
      </Specimen>
    </Group>
  );
}

/* ── Type, shape, elevation ──────────────────────────────────────────────────────────────────────────────────── */

const TYPE = [
  ["text-3xl font-semibold", "26.4", "KPI values"],
  ["text-2xl font-semibold", "22", "Page titles"],
  ["text-xl font-semibold", "17.6", "Section headings"],
  ["text-base", "15.4", "Card titles"],
  ["text-sm", "14.3", "Body text"],
  ["text-xs", "13.2", "Controls and tables"],
  ["text-caption", "12.1", "Captions"],
  ["text-2xs", "11", "Labels, the smallest size"],
] as const;

function Type() {
  return (
    <Group title="Type" note="Satoshi for headings, Noto Sans for everything else. Table text sits 2px above its size here.">
      <div className="w-full divide-y divide-border rounded-lg bg-card px-5 shadow-card">
        {TYPE.map(([cls, px, use]) => (
          <div key={cls} className="flex items-baseline gap-6 py-3">
            <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">{px}</span>
            <span className={`${cls} ${cls.includes("semibold") ? "font-heading" : ""} min-w-0 flex-1 text-foreground`}>Net profit rose to $48,210 this month</span>
            <span className="text-xs text-muted-foreground">{use}</span>
          </div>
        ))}
      </div>
    </Group>
  );
}

const box = "h-20 w-32 bg-card";
const plain = "h-20 w-32 bg-[hsl(var(--card))]"; // bg-card always brings the card's own shadow
function Shape() {
  return (
    <Group title="Shape and shadow">
      <Specimen name="24px corner" note="Cards, tables, page bar"><div className={`${box} rounded-lg shadow-card`} /></Specimen>
      <Specimen name="20px corner" note="Menus and popovers"><div className={`${box} border border-border`} style={{ borderRadius: "var(--radius-panel)" }} /></Specimen>
      <Specimen name="10px corner" note="Buttons, fields, chips"><div className="h-8 w-32 rounded-md bg-selected" /></Specimen>
      <Specimen name="7px corner" note="Small parts"><div className="h-6 w-16 rounded-sm bg-selected" /></Specimen>
      <Specimen name="Card shadow"><div className={`${box} rounded-lg shadow-card`} /></Specimen>
      <Specimen name="Menu shadow"><div className={plain} style={{ borderRadius: "var(--radius-panel)", boxShadow: "var(--pop-rim), var(--pop-lift)" }} /></Specimen>
      <Specimen name="Dialog shadow" note="10px corners"><div data-floating-panel="" className="relative isolate h-20 w-32"><NotchFrame /></div></Specimen>
      <Specimen name="Focus ring"><div className={`${plain} rounded-md ring-2 ring-ring`} /></Specimen>
    </Group>
  );
}

/* ── Icons and marks ─────────────────────────────────────────────────────────────────────────────────────────── */

function Icons() {
  return (
    <>
      <Group title="Anarix icons" note="Drawn for this app: 16px grid, 1.3 stroke, round joins.">
        <div className="w-full rounded-lg bg-card p-4 shadow-card">
          <IconGallery />
        </div>
      </Group>
      <Group title="Other icons in use" note="From Lucide, on the screens in this design system.">
        <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-3 rounded-lg bg-card p-4 shadow-card">
          {Object.entries(LUCIDE_IN_APP).map(([name, Icon]) => (
            <div key={name} className="flex flex-col items-center gap-1.5 rounded-md p-2 text-muted-foreground">
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate text-2xs">{name}</span>
            </div>
          ))}
        </div>
      </Group>
      <Group title="Logo and marketplace marks">
        <Specimen name="Logo"><AnarixLogo className="h-8 w-auto" /></Specimen>
        <Specimen name="Logo symbol"><AnarixLogo variant="symbol" className="h-8 w-auto" /></Specimen>
        <Specimen name="One-color mark"><AnarixMark size={28} className="text-foreground" /></Specimen>
        <Specimen name="Ann mark"><AanMark size={24} className="text-foreground" /></Specimen>
        <Specimen name="Marketplaces · Selected">
          <div className="flex items-center gap-4"><BrandBadge brand="amazon" selected size={24} /><BrandBadge brand="walmart" selected size={24} /></div>
        </Specimen>
        <Specimen name="Marketplaces · Not selected">
          <div className="flex items-center gap-4 text-muted-foreground"><BrandBadge brand="amazon" selected={false} size={24} /><BrandBadge brand="walmart" selected={false} size={24} /><ShopifyIcon size={24} /><TikTokIcon size={24} /></div>
        </Specimen>
        <Specimen name="Solid calendar"><AnxCalendarSolid className="h-6 w-6 text-primary-text" /></Specimen>
      </Group>
    </>
  );
}

export default function Foundations() {
  return (
    <>
      <Colors />
      <DataColors />
      <Type />
      <Shape />
      <Icons />
    </>
  );
}
