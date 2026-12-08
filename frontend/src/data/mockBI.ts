/**
 * Business Intelligence mock data, shaped like the old app's SERP endpoints (Brand SOV, brand analytics, Keyword SOV,
 * Product SOV, Keyword Tracker). Every number is deterministic: it comes from a hash of its inputs, so the same
 * keyword / brand / frequency always draws the same chart.
 */
import { differenceInCalendarDays, format, subDays, subWeeks } from "date-fns";
import { productImageFor } from "@/lib/productImage";

export type SovFrequency = "hourly" | "daily" | "weekly";
export type SovPosition = "all" | "sp-top" | "sp-middle" | "sp-bottom" | "sb-headline" | "sb-video";

export const POSITION_OPTIONS: { value: SovPosition; label: string }[] = [
  { value: "all", label: "All" },
  { value: "sp-top", label: "Sponsored top" },
  { value: "sp-middle", label: "Sponsored middle" },
  { value: "sp-bottom", label: "Sponsored bottom" },
  { value: "sb-headline", label: "Sponsored headline" },
  { value: "sb-video", label: "Sponsored video" },
];

/** Brand SOV can look hour by hour; Keyword and Product SOV go by day or week (as in the old app). */
export const FREQUENCY_OPTIONS: { value: SovFrequency; label: string }[] = [
  { value: "hourly", label: "Hourly" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
];
export const MI_FREQUENCY_OPTIONS = FREQUENCY_OPTIONS.filter((f) => f.value !== "hourly");

// ---------- deterministic noise ----------
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}
const noise = (...parts: (string | number)[]) => hash(parts.join("|"));
const round1 = (n: number) => Math.round(n * 10) / 10;

// ---------- keywords ----------
export const SOV_KEYWORDS = [
  "memory foam mattress",
  "queen mattress",
  "king size mattress",
  "twin mattress",
  "mattress topper",
  "cooling mattress",
  "hybrid mattress",
  "firm mattress",
  "mattress in a box",
  "foam mattress full",
];

// ---------- brands ----------
/** The brand names this account sells under (the old app's "brand name variations"). */
export const OWN_BRANDS = ["Napqueen", "Napqueen Elite"];

const BRAND_NAMES = ["Zinus", "Linenspa", "Lucid", "Casper", "Napqueen", "Tuft & Needle", "Nectar", "Purple", "Tempur-Pedic", "Serta", "Sealy", "Siena", "Novilla", "Molblly"];

export interface BrandSovRow {
  rank: number;
  brand: string;
  productCount: number;
  appearance: number;
  organicSov: number;
  sponsoredSov: number;
  totalSov: number;
}

/** The brand table for one keyword + position, ranked by total SOV (rank 1 = biggest share). */
export function brandSovRows(keyword: string, position: SovPosition): BrandSovRow[] {
  const rows = BRAND_NAMES.map((brand, i) => {
    const weight = (BRAND_NAMES.length - i) / BRAND_NAMES.length;
    const organicSov = round1((position.startsWith("s") ? 0.3 : 1) * (1 + weight * 9 * (0.6 + noise(keyword, brand, "o") * 0.8)));
    const sponsoredSov = round1(1 + weight * 10 * (0.5 + noise(keyword, brand, position, "s")));
    return {
      brand,
      productCount: Math.round(12 + weight * 140 * (0.4 + noise(keyword, brand, "pc"))),
      appearance: round1(35 + weight * 55 * (0.6 + noise(keyword, brand, "ap") * 0.4)),
      organicSov,
      sponsoredSov,
      totalSov: round1(organicSov + sponsoredSov),
    };
  });
  return rows.sort((a, b) => b.totalSov - a.totalSov).map((r, i) => ({ ...r, rank: i + 1 }));
}

/** The period before [from, to], same length, as "Nov 24 – 30" (what the metric cards compare against). */
export function previousRangeText(from: Date, to: Date) {
  const days = differenceInCalendarDays(to, from) + 1;
  const prevTo = subDays(from, 1);
  return `${format(subDays(prevTo, days - 1), "MMM d")} – ${format(prevTo, "MMM d")}`;
}

/** The x-axis labels for a frequency, oldest first, ending on `end`. */
export function periodLabels(frequency: SovFrequency, end: Date): string[] {
  if (frequency === "hourly") return Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);
  if (frequency === "daily") return Array.from({ length: 14 }, (_, i) => format(subDays(end, 13 - i), "MMM d"));
  return Array.from({ length: 8 }, (_, i) => `Wk of ${format(subWeeks(end, 7 - i), "MMM d")}`);
}

export type SeriesPoint = { label: string } & Record<string, number | string>;

/** Brand total SOV over time: one key per brand, plus `${brand}__organic` / `__sponsored` for the compared brand. */
export function brandSovSeries(keyword: string, position: SovPosition, frequency: SovFrequency, end: Date, brands: string[]): SeriesPoint[] {
  const rows = brandSovRows(keyword, position);
  return periodLabels(frequency, end).map((label) => {
    const point: SeriesPoint = { label };
    for (const b of brands) {
      const row = rows.find((r) => r.brand === b);
      if (!row) continue;
      const o = Math.max(0, round1(row.organicSov * (0.75 + noise(keyword, b, label, "o") * 0.5)));
      const s = Math.max(0, round1(row.sponsoredSov * (0.75 + noise(keyword, b, label, "s") * 0.5)));
      point[b] = round1(o + s);
      point[`${b}__organic`] = o;
      point[`${b}__sponsored`] = s;
    }
    return point;
  });
}

export interface MetricWithPrevious {
  current: number;
  previous: number;
  /** % change from previous to current. */
  change: number;
}

export interface BrandMetrics {
  brand: string;
  organicSov: MetricWithPrevious;
  sponsoredSov: MetricWithPrevious;
  totalSov: MetricWithPrevious;
  productCount: MetricWithPrevious;
}

const withPrev = (current: number, seed: string, integer = false): MetricWithPrevious => {
  const raw = current * (0.8 + noise("prev", seed, current) * 0.4);
  const previous = integer ? Math.round(raw) : round1(raw);
  return { current, previous, change: previous ? round1(((current - previous) / previous) * 100) : 0 };
};

/** The metric strip for one brand (the old "Brand metrics" row). */
export function brandMetrics(brand: string, keyword: string, position: SovPosition): BrandMetrics {
  const row = brandSovRows(keyword, position).find((r) => r.brand === brand);
  const o = row?.organicSov ?? 0;
  const s = row?.sponsoredSov ?? 0;
  return {
    brand,
    organicSov: withPrev(o, `${brand}${keyword}o`),
    sponsoredSov: withPrev(s, `${brand}${keyword}s`),
    totalSov: withPrev(round1(o + s), `${brand}${keyword}t`),
    productCount: withPrev(row?.productCount ?? 0, `${brand}${keyword}p`, true),
  };
}

// ---------- brand analytics (one brand's products) ----------
export interface BrandProductRow {
  asin: string;
  title: string;
  image: string;
  appearance: number;
  salePrice: number;
  stars: number;
  ratingCount: number;
  avgRank: number;
  avgOrganicRank: number | null;
  avgSponsoredRank: number | null;
}

const PRODUCT_KINDS = ["Memory Foam Mattress", "Hybrid Mattress", "Gel Mattress Topper", "Cooling Pillow", "Bunkie Board", "Mattress Protector", "Foam Mattress, Queen", "Pocket Coil Mattress", "Kids Mattress, Twin", "Bamboo Mattress Pad", "Folding Mattress", "Latex Mattress"];

/** The brand's products seen for the keyword, best average rank first. */
export function brandProducts(brand: string, keyword: string): BrandProductRow[] {
  const count = 6 + Math.round(noise(brand, keyword, "n") * 8);
  const rows = Array.from({ length: count }, (_, i) => {
    const kind = PRODUCT_KINDS[(i + Math.round(noise(brand, "k") * 10)) % PRODUCT_KINDS.length];
    const size = [8, 10, 12, 14][i % 4];
    const title = `${brand} ${size}" ${kind}`;
    const organic = noise(brand, keyword, i, "org") > 0.2 ? Math.round(2 + noise(brand, keyword, i, "or") * 40) : null;
    const sponsored = noise(brand, keyword, i, "spn") > 0.35 ? Math.round(1 + noise(brand, keyword, i, "sr") * 24) : null;
    const ranks = [organic, sponsored].filter((r): r is number => r != null);
    return {
      asin: `B0${Math.floor(noise(brand, i, "asin") * 1e8).toString(36).toUpperCase().padStart(8, "X")}`,
      title,
      image: productImageFor(title),
      appearance: round1(10 + noise(brand, keyword, i, "ap") * 85),
      salePrice: Math.round((89 + noise(brand, i, "p") * 520) * 100) / 100,
      stars: round1(3.6 + noise(brand, i, "st") * 1.4),
      ratingCount: Math.round(80 + noise(brand, i, "rc") * 42000),
      avgRank: ranks.length ? Math.round(ranks.reduce((a, b) => a + b, 0) / ranks.length) : 48,
      avgOrganicRank: organic,
      avgSponsoredRank: sponsored,
    };
  });
  return rows.sort((a, b) => a.avgRank - b.avgRank);
}

/** Average rank over time for the given ASINs (lower is better). */
export function brandRankSeries(brand: string, keyword: string, frequency: SovFrequency, end: Date, asins: string[]): SeriesPoint[] {
  const products = brandProducts(brand, keyword);
  return periodLabels(frequency, end).map((label) => {
    const point: SeriesPoint = { label };
    for (const a of asins) {
      const p = products.find((x) => x.asin === a);
      if (p) point[a] = Math.max(1, Math.round(p.avgRank * (0.7 + noise(a, label) * 0.6)));
    }
    return point;
  });
}

// ---------- Keyword SOV ----------
export interface KeywordSovRow {
  id: string;
  keyword: string;
  label: string;
  productCount: number;
  appearance: number;
  organicSov: number;
  sponsoredSov: number;
  totalSov: number;
}

/** One row per keyword per period, for the chosen brand. */
export function keywordSovRows(brand: string, keywords: string[], frequency: SovFrequency, end: Date): KeywordSovRow[] {
  const labels = periodLabels(frequency, end);
  return keywords.flatMap((keyword) =>
    labels.map((label) => {
      const o = round1(0.5 + noise(brand, keyword, label, "o") * 6);
      const s = round1(0.5 + noise(brand, keyword, label, "s") * 7);
      return {
        id: `${keyword}|${label}`,
        keyword,
        label,
        productCount: Math.round(3 + noise(brand, keyword, label, "pc") * 30),
        appearance: round1(20 + noise(brand, keyword, label, "ap") * 70),
        organicSov: o,
        sponsoredSov: s,
        totalSov: round1(o + s),
      };
    }),
  );
}

/** The chart's bars: organic + sponsored SOV per period, averaged over the chosen keywords. */
export function keywordSovSeries(rows: KeywordSovRow[], labels: string[]): SeriesPoint[] {
  return labels.map((label) => {
    const at = rows.filter((r) => r.label === label);
    const avg = (k: "organicSov" | "sponsoredSov") => (at.length ? round1(at.reduce((a, r) => a + r[k], 0) / at.length) : 0);
    return { label, organic: avg("organicSov"), sponsored: avg("sponsoredSov") };
  });
}

// ---------- Product SOV ----------
export interface SovProduct {
  asin: string;
  title: string;
  image: string;
}

/** The account's own products that show up in tracked searches (the old Product SOV "Products" picker). */
export const SOV_PRODUCTS: SovProduct[] = [
  'Napqueen 10" Memory Foam Mattress, Queen',
  'Napqueen 12" Hybrid Mattress, King',
  'Napqueen 8" Gel Memory Foam, Twin',
  'Napqueen 3" Mattress Topper, Queen',
  'Napqueen Elite 14" Cooling Hybrid, King',
  'Napqueen 6" Bamboo Charcoal Foam, Full',
].map((title, i) => ({ asin: `B08NQ${String(1000 + i * 137).padStart(5, "0")}`, title, image: productImageFor(title) }));

export interface ProductSovRow {
  id: string;
  asin: string;
  keyword: string;
  label: string;
  appearance: number;
  avgRank: number;
  avgOrganicRank: number | null;
  avgSponsoredRank: number | null;
}

/** One row per keyword per period for one product. */
export function productSovRows(asin: string, frequency: SovFrequency, end: Date): ProductSovRow[] {
  const labels = periodLabels(frequency, end);
  const keywords = SOV_KEYWORDS.filter((k) => noise(asin, k) > 0.45).slice(0, 4);
  return keywords.flatMap((keyword) =>
    labels.map((label) => {
      const organic = noise(asin, keyword, label, "o?") > 0.15 ? Math.round(1 + noise(asin, keyword, label, "o") * 35) : null;
      const sponsored = noise(asin, keyword, label, "s?") > 0.3 ? Math.round(1 + noise(asin, keyword, label, "s") * 18) : null;
      const ranks = [organic, sponsored].filter((r): r is number => r != null);
      return {
        id: `${asin}|${keyword}|${label}`,
        asin,
        keyword,
        label,
        appearance: round1(5 + noise(asin, keyword, label, "ap") * 80),
        avgRank: ranks.length ? Math.round(ranks.reduce((a, b) => a + b, 0) / ranks.length) : 40,
        avgOrganicRank: organic,
        avgSponsoredRank: sponsored,
      };
    }),
  );
}

/** The chart's bars: appearance per period, averaged over the product's keywords. */
export function productSovSeries(rows: ProductSovRow[], labels: string[]): SeriesPoint[] {
  return labels.map((label) => {
    const at = rows.filter((r) => r.label === label);
    return { label, appearance: at.length ? round1(at.reduce((a, r) => a + r.appearance, 0) / at.length) : 0 };
  });
}

// ---------- Keyword Tracker ----------
export type TrackerChannel = "amazon" | "walmart";

export interface TrackerKeyword {
  id: string;
  keyword: string;
  createdAt: string;
  updatedAt: string;
  /** Country codes the keyword is tracked in. */
  countries: string[];
  /** Marketplaces the keyword is tracked on. */
  channels: TrackerChannel[];
  isActive: boolean;
}

export const COUNTRIES: Record<string, { name: string }> = {
  US: { name: "United States" },
  CA: { name: "Canada" },
  MX: { name: "Mexico" },
  UK: { name: "United Kingdom" },
  DE: { name: "Germany" },
};

export const trackerKeywords: TrackerKeyword[] = SOV_KEYWORDS.map((keyword, i) => {
  const created = subDays(new Date("2026-12-01T10:00:00Z"), 4 + i * 6);
  return {
    id: `kw-${i + 1}`,
    keyword,
    createdAt: created.toISOString(),
    updatedAt: subDays(new Date("2026-12-07T15:00:00Z"), i).toISOString(),
    countries: i === 7 ? ["US", "CA"] : ["US"],
    channels: i % 3 === 1 ? ["amazon"] : ["amazon", "walmart"],
    isActive: i !== 5 && i !== 8,
  };
});

/** Splits what someone typed into keywords: comma or new-line separated, trimmed, lower-cased. Keywords need at least
 *  two characters and only letters, numbers, spaces, & ' " - . (the old app's rule); the rest come back as invalid. */
export function parseKeywords(text: string): { valid: string[]; invalid: string[] } {
  const parts = text.split(/[,\n]/).map((p) => p.trim().replace(/\s+/g, " ").toLowerCase()).filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const p of parts) (p.length >= 2 && /^[\p{L}\p{N} &'".-]+$/u.test(p) ? valid : invalid).push(p);
  return { valid: [...new Set(valid)], invalid };
}
