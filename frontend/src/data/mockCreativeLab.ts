import { catalogProducts } from "@/data/mockCatalog";
import type { MeasurePoint, Opportunity, SellerFact, ShopperTheme, SlotPlan, SourceTag } from "@/types/creativeLab";

/** Illustrative only. Every product here is a catalogProducts id, so the name/image/SKU come from the catalog. */
export const opportunities: Opportunity[] = [
  {
    productId: "cat-001", category: "Electronics › Headphones › Earbuds", kind: "main-ctr", priority: "high",
    adSpend: 6820, impressions: 1_840_000, clicks: 7730, ctr: 0.42, cvr: 8.6, adSales: 41_260, tacos: 7.7, contribution: 12_440, listingScore: 72,
    hypothesis: "Paid traffic is high but clickthrough is weak: the main image is the first thing to review.",
    shopperQuestion: "Will these stay in and block the noise on my commute?",
  },
  {
    productId: "cat-002", category: "Smart Home › Hubs & Controllers", kind: "objection", priority: "high",
    adSpend: 4210, impressions: 920_000, clicks: 6530, ctr: 0.71, cvr: 5.1, adSales: 18_400, tacos: 12.4, contribution: 7320, listingScore: 68,
    hypothesis: "Shoppers click but hesitate: reviews keep asking which devices it works with.",
    shopperQuestion: "Will this work with the devices I already own?",
  },
  {
    productId: "cat-004", category: "Electronics › Power Banks", kind: "coverage", priority: "medium",
    adSpend: 3960, impressions: 1_120_000, clicks: 6500, ctr: 0.58, cvr: 7.3, adSales: 23_900, tacos: 9.8, contribution: 4840, listingScore: 77,
    hypothesis: "The gallery skips the questions buyers ask most: real charge counts and what fits in a bag.",
    shopperQuestion: "How many phone charges do I actually get, and will it fit in my bag?",
  },
  {
    productId: "cat-006", category: "Computers › Mice", kind: "spend-cvr", priority: "medium",
    adSpend: 2180, impressions: 410_000, clicks: 3530, ctr: 0.86, cvr: 4.2, adSales: 6100, tacos: 18.6, contribution: -320, listingScore: 64,
    hypothesis: "High spend with low conversion: the listing doesn't show hand size or grip, so clicks don't buy.",
    shopperQuestion: "Will this fit my hand and stop my wrist hurting?",
  },
  {
    productId: "cat-005", category: "Kitchen › Water Bottles", kind: "main-ctr", priority: "low",
    adSpend: 1640, impressions: 690_000, clicks: 3800, ctr: 0.55, cvr: 9.4, adSales: 11_300, tacos: 6.1, contribution: 5210, listingScore: 81,
    hypothesis: "Converts well once clicked, but the thumbnail blends in with competitors.",
    shopperQuestion: "Does it really keep drinks cold all day without leaking?",
  },
  {
    productId: "cat-008", category: "Sports › Yoga Mats", kind: "coverage", priority: "low",
    adSpend: 1210, impressions: 380_000, clicks: 2900, ctr: 0.76, cvr: 6.8, adSales: 7800, tacos: 8.4, contribution: 2960, listingScore: 79,
    hypothesis: "Thickness and grip are the top review themes, and only one image shows either.",
    shopperQuestion: "Is it thick enough for my knees and grippy when I sweat?",
  },
];

export const OPPORTUNITY_LABEL: Record<Opportunity["kind"], string> = {
  "main-ctr": "Main image · CTR",
  objection: "Objection · reviews",
  coverage: "Image coverage",
  "spend-cvr": "High spend · low CVR",
};

const R = (label: string): SourceTag => ({ label, kind: "reviews" });
const L = (label: string): SourceTag => ({ label, kind: "listing" });
const C = (label: string): SourceTag => ({ label, kind: "catalog" });
const A = (label: string): SourceTag => ({ label, kind: "ads" });
const K = (label: string): SourceTag => ({ label, kind: "competitor" });

interface Research {
  bullets: string[];
  themes: ShopperTheme[];
  slots: SlotPlan[];
  facts: SellerFact[];
  reviewCount: number;
}

const main = (title: string, direction: string): SlotPlan => ({
  id: "main", slot: "MAIN", title, question: "Is this the product I searched for?", direction, sources: [C("Product image"), L("Policy preflight")],
});

export const research: Record<string, Research> = {
  "cat-001": {
    reviewCount: 146,
    bullets: [
      "Active noise cancellation with three listening modes",
      "Up to 8 hours per charge, 32 with the case",
      "IPX5 sweat and splash resistance",
      "Three ear-tip sizes in the box",
    ],
    themes: [
      { id: "t1", title: "Fit and comfort on long wear", detail: "Repeated in 22 of 146 recent reviews; the gallery never shows the ear tips or a worn shot.", sources: [R("Reviews · 30D"), L("Listing image 3")], status: "verified" },
      { id: "t2", title: "Noise cancelling on transit", detail: "Shoppers compare ANC to two competitors; the current callout is too small to read on mobile.", sources: [L("Bullet 1"), K("Competitor gallery")], status: "verified" },
      { id: "t3", title: "Battery life per charge", detail: "9 reviews question the 8-hour figure. Don't show a number until the seller confirms test data.", sources: [R("9 review mentions")], status: "confirm" },
    ],
    slots: [
      main("Product-first hero", "Both earbuds and the open case on pure white; product fills ~85% of the frame. No text, props or badges."),
      { id: "pt01", slot: "PT01", title: "Fits and stays in", question: "Will these stay in when I move?", direction: "Close crop of an earbud worn in profile; show the three tip sizes beside it.", sources: [R("Fit theme · 22 reviews"), C("Included components")] },
      { id: "pt02", slot: "PT02", title: "Quiet on the commute", question: "Does noise cancelling actually work?", direction: "Train-carriage scene, soft blur; one short callout for the three ANC modes.", sources: [L("Bullet 1"), L("Listing image 2")] },
      { id: "pt03", slot: "PT03", title: "What's in the box", question: "What do I get?", direction: "Flat lay of only the catalog's included components: buds, case, cable, tips.", sources: [C("Included components"), L("Listing image 1")] },
    ],
    facts: [{ id: "f1", label: "Battery life per charge", why: "No verified value in catalog, listing or source images." }],
  },
  "cat-002": {
    reviewCount: 88,
    bullets: ["Works with Alexa and Google Assistant", "Zigbee and Wi-Fi in one hub", "Local automations keep running offline", "Set up in the app in about 5 minutes"],
    themes: [
      { id: "t1", title: "Device compatibility", detail: "The #1 question in reviews and Q&A; the gallery has no compatibility image.", sources: [R("31 review mentions"), L("Q&A")], status: "verified" },
      { id: "t2", title: "Setup effort", detail: "Shoppers worry about setup; reviews say it's quick, but no image shows it.", sources: [R("Setup theme"), L("Bullet 4")], status: "verified" },
      { id: "t3", title: "Matter support", detail: "Asked often. Only show it if the seller confirms the firmware supports Matter.", sources: [R("12 review mentions")], status: "confirm" },
    ],
    slots: [
      main("Hub on white", "The hub front-on with a slight angle, on white; no screens, app UI or logos of other brands."),
      { id: "pt01", slot: "PT01", title: "Works with what you own", question: "Will it work with my devices?", direction: "Hub at the center, device categories around it (bulbs, plugs, sensors). Category icons only, no third-party marks.", sources: [L("Bullet 1"), C("Compatibility attribute")] },
      { id: "pt02", slot: "PT02", title: "Set up in minutes", question: "Is it hard to set up?", direction: "Three-step strip: plug in, scan, done. Keep the copy to three words per step.", sources: [L("Bullet 4"), R("Setup theme")] },
    ],
    facts: [{ id: "f1", label: "Matter support", why: "The catalog and listing don't say whether the firmware supports Matter." }],
  },
  "cat-004": {
    reviewCount: 203,
    bullets: ["20000mAh capacity", "20W USB-C fast charging", "Two outputs: charge two devices at once", "Airline carry-on friendly"],
    themes: [
      { id: "t1", title: "Real-world phone charges", detail: "Buyers want charge counts, not mAh. Only show counts the seller can back with test data.", sources: [R("27 review mentions")], status: "confirm" },
      { id: "t2", title: "Size in a bag", detail: "\"Heavier than expected\" shows up in 14 reviews; no image shows scale.", sources: [R("14 review mentions"), C("Dimensions")], status: "verified" },
      { id: "t3", title: "Charging two devices", detail: "A strength buyers praise, shown only in a small icon today.", sources: [L("Bullet 3"), R("Reviews · 30D")], status: "verified" },
    ],
    slots: [
      main("Power bank hero", "Front-facing on white with the ports visible; no cables or phones in the MAIN image."),
      { id: "pt01", slot: "PT01", title: "Fits in your bag", question: "How big is it really?", direction: "In a daypack pocket next to a phone for scale; dimensions from the catalog only.", sources: [C("Dimensions"), R("Size theme")] },
      { id: "pt02", slot: "PT02", title: "Two at once", question: "Can I charge my phone and earbuds together?", direction: "Phone and earbuds charging side by side; label the two outputs.", sources: [L("Bullet 3")] },
      { id: "pt03", slot: "PT03", title: "How many charges", question: "How many times will it charge my phone?", direction: "Simple count graphic, filled in only after the seller confirms the figure.", sources: [R("27 review mentions")] },
    ],
    facts: [{ id: "f1", label: "Phone charges per full battery", why: "Needs the seller's test figure; mAh alone isn't a charge count." }],
  },
  "cat-006": {
    reviewCount: 64,
    bullets: ["Vertical ergonomic shape", "Silent clicks", "Bluetooth and 2.4GHz receiver", "Rechargeable, USB-C"],
    themes: [
      { id: "t1", title: "Hand size", detail: "Returns mention it being too small; the listing never shows it in a hand.", sources: [R("11 review mentions"), C("Dimensions")], status: "verified" },
      { id: "t2", title: "Wrist comfort", detail: "The main reason people buy; one image shows it, with a dense callout.", sources: [L("Bullet 1"), L("Listing image 2")], status: "verified" },
    ],
    slots: [
      main("Mouse on white", "Three-quarter view showing the vertical shape; on white, no hand or desk."),
      { id: "pt01", slot: "PT01", title: "Fits your hand", question: "Will it fit my hand?", direction: "Hand on the mouse from the side, with the dimensions from the catalog.", sources: [C("Dimensions"), R("Hand-size theme")] },
      { id: "pt02", slot: "PT02", title: "A natural wrist angle", question: "Will it help my wrist?", direction: "Side-by-side wrist angle: flat mouse vs vertical. Show posture, not medical claims.", sources: [L("Bullet 1")] },
    ],
    facts: [],
  },
  "cat-005": {
    reviewCount: 312,
    bullets: ["Double-wall vacuum insulation", "Leak-proof lid", "32oz, fits most car cup holders", "BPA free"],
    themes: [
      { id: "t1", title: "Cold all day", detail: "The top praise in reviews; the hours figure needs the seller's test data.", sources: [R("41 review mentions")], status: "confirm" },
      { id: "t2", title: "Leak-proof in a bag", detail: "Shoppers want proof; one review photo shows it upside down.", sources: [R("Leak theme"), L("Bullet 2")], status: "verified" },
    ],
    slots: [
      main("Bottle hero", "Upright bottle with lid on, on white; a clean highlight, no condensation props."),
      { id: "pt01", slot: "PT01", title: "Won't leak", question: "Will it leak in my bag?", direction: "Bottle lying in an open tote; keep it simple and honest.", sources: [L("Bullet 2"), R("Leak theme")] },
    ],
    facts: [{ id: "f1", label: "Hours cold / hours hot", why: "No verified test figure in catalog or listing." }],
  },
  "cat-008": {
    reviewCount: 129,
    bullets: ["Extra-thick cushioning", "Non-slip textured surface", "Carry strap included", "Free of PVC"],
    themes: [
      { id: "t1", title: "Knee comfort", detail: "Thickness is the most-mentioned plus; no image shows it in a pose.", sources: [R("19 review mentions"), C("Thickness attribute")], status: "verified" },
      { id: "t2", title: "Grip when sweaty", detail: "Mixed reviews; show texture, avoid absolute \"never slips\" claims.", sources: [R("Grip theme"), L("Bullet 2")], status: "verified" },
    ],
    slots: [
      main("Rolled mat hero", "Mat partly unrolled on white, showing its edge thickness."),
      { id: "pt01", slot: "PT01", title: "Kind to your knees", question: "Is it thick enough?", direction: "Kneeling pose close-up with the catalog thickness noted.", sources: [C("Thickness attribute"), R("Comfort theme")] },
      { id: "pt02", slot: "PT02", title: "Grip texture", question: "Will I slip?", direction: "Macro of the surface texture; no absolute claims.", sources: [L("Bullet 2")] },
    ],
    facts: [],
  },
};

/** Cost per rendered asset at each quality (shown before anything renders). */
export const COST_PER_ASSET = { standard: 0.08, high: 0.14 } as const;

/** Before/after daily series around the change date (day 0). Observational, not an experiment. */
export function measureSeries(productId: string): MeasurePoint[] {
  const o = opportunityFor(productId) ?? opportunities[0];
  let seed = productId.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280 - 0.5);
  return Array.from({ length: 28 }, (_, i) => {
    const after = i >= 14;
    const lift = after ? 1 + Math.min(1, (i - 13) / 5) * 0.18 : 1;
    const ctr = +(o.ctr * lift * (1 + rnd() * 0.12)).toFixed(2);
    const cvr = +(o.cvr * (after ? 1.06 : 1) * (1 + rnd() * 0.1)).toFixed(1);
    const sales = Math.round((o.adSales / 30) * lift * (1 + rnd() * 0.15));
    return {
      day: i < 14 ? `D-${14 - i}` : `D+${i - 13}`,
      ctr, cvr, sales,
      tacos: +(o.tacos / lift * (1 + rnd() * 0.08)).toFixed(1),
      profit: Math.round((o.contribution / 30) * lift + rnd() * 80),
    };
  });
}

/** What else changed in the window (so before/after isn't read as cause). */
export const measureContext = [
  { label: "Price", detail: "No change in the window" },
  { label: "Promotions", detail: "A 10% coupon ran D+3 → D+6" },
  { label: "Ads", detail: "Budget raised 12% on D+1" },
  { label: "Seasonality", detail: "Category traffic up ~4% week over week" },
];

/** Any catalog product opens a workspace: products without hand-written research get a generic, honest starting
 *  point built from their own catalog row (fewer themes, nothing that would need a claim). */
export function opportunityFor(productId: string): Opportunity | undefined {
  const known = opportunities.find((o) => o.productId === productId);
  if (known) return known;
  const p = catalogProducts.find((x) => x.id === productId);
  if (!p) return undefined;
  const spend = p.adSpend || 800;
  const clicks = Math.round(spend / 0.9);
  return {
    productId, category: "Catalog", kind: "coverage", priority: "low",
    adSpend: spend, impressions: clicks * 140, clicks, ctr: +(100 / 140).toFixed(2), cvr: 7.2, adSales: Math.round(spend * 4.2),
    tacos: p.totalSales ? +((spend / p.totalSales) * 100).toFixed(1) : 9, contribution: Math.round((p.price - p.cogs) * p.totalUnits * 0.25 - spend),
    listingScore: 75,
    hypothesis: "No strong signal yet: start by checking which shopper questions the gallery leaves unanswered.",
    shopperQuestion: "Is this the right product for what I need?",
  };
}

export function researchFor(productId: string): Research | undefined {
  if (research[productId]) return research[productId];
  const p = catalogProducts.find((x) => x.id === productId);
  if (!p) return undefined;
  return {
    reviewCount: p.reviewCount,
    bullets: ["Bullet 1 from the live listing", "Bullet 2 from the live listing", "Bullet 3 from the live listing"],
    themes: [
      { id: "t1", title: "Product at a glance", detail: "Make the product unmistakable at thumbnail size.", sources: [C("Product image")], status: "verified" },
      { id: "t2", title: "Top review theme", detail: `Pulled from ${p.reviewCount.toLocaleString()} reviews once the analysis runs.`, sources: [R("Reviews · 30D")], status: "verified" },
    ],
    slots: [
      main("Product-first hero", "The product on pure white, filling most of the frame. No text, props or badges."),
      { id: "pt01", slot: "PT01", title: "In use", question: "How would I use it?", direction: "The product in its everyday setting; no claims beyond the listing.", sources: [L("Bullets")] },
    ],
    facts: [],
  };
}
