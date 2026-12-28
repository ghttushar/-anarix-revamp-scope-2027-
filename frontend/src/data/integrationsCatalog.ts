/**
 * Settings › Integrations: every integration the directory lists. Three are live (their connect flows are real);
 * the rest are Coming soon, shown on letter tiles (no brand logos) with a "Notify me" instead of Connect.
 */
import { VIZ } from "@/lib/constants/metrics";

export type IntegrationCategory =
  | "ai"
  | "chat"
  | "marketplaces"
  | "ads"
  | "analytics"
  | "warehouses"
  | "sheets"
  | "crm"
  | "email"
  | "inventory"
  | "finance"
  | "reviews"
  | "productivity";

export const CATEGORIES: { id: IntegrationCategory; label: string; tint: string }[] = [
  { id: "ai", label: "AI assistants", tint: VIZ.violet },
  { id: "chat", label: "Chat & messaging", tint: VIZ.teal },
  { id: "marketplaces", label: "Marketplaces & storefronts", tint: VIZ.orange },
  { id: "ads", label: "Ads", tint: VIZ.magenta },
  { id: "analytics", label: "Analytics & BI", tint: VIZ.azure },
  { id: "warehouses", label: "Data warehouses", tint: VIZ.ocean },
  { id: "sheets", label: "Spreadsheets & docs", tint: VIZ.deepTeal },
  { id: "crm", label: "CRM & support", tint: VIZ.amethyst },
  { id: "email", label: "Email & SMS", tint: VIZ.orchid },
  { id: "inventory", label: "Inventory & logistics", tint: VIZ.sienna },
  { id: "finance", label: "Finance & accounting", tint: VIZ.copper },
  { id: "reviews", label: "Reviews & social", tint: VIZ.sky },
  { id: "productivity", label: "Productivity & automation", tint: VIZ.slate },
];

export const categoryOf = (id: IntegrationCategory) => CATEGORIES.find((c) => c.id === id)!;

/** What a second connection is called: "Connect another number". */
export type MultiKind = "number" | "account" | "workspace";

export interface CatalogIntegration {
  id: string;
  name: string;
  category: IntegrationCategory;
  /** One line on the card. */
  blurb: string;
  /** A short paragraph on the detail page. */
  about: string;
  /** "What Ann can do with it". */
  capabilities: string[];
  /** "Data it uses". */
  dataUsed: string[];
  status: "live" | "soon";
  featured?: boolean;
  /** Higher sorts first under Popular. */
  popularity: number;
  /** Added recently: sorts first under New, and gets a New pill while not connected. */
  isNew?: boolean;
  multi?: MultiKind;
}

const LIVE: CatalogIntegration[] = [
  {
    id: "mcp",
    name: "MCP",
    category: "ai",
    blurb: "Connect Claude or ChatGPT to Ann for marketplace intelligence in your assistant.",
    about:
      "Model Context Protocol lets your AI assistant ask Ann about your stores. Connect Claude, ChatGPT, or both, and connect again any time to add another account.",
    capabilities: [
      "Answer questions about sales, ads and profit from your assistant",
      "Pull campaign, keyword and product numbers into a chat",
      "Explain alerts and suggest the next step",
    ],
    dataUsed: ["Store and marketplace metrics (read only)", "Campaign and product names", "Alerts Ann has raised"],
    status: "live",
    featured: true,
    popularity: 100,
    isNew: true,
    multi: "account",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    category: "chat",
    blurb: "Get operational alerts on WhatsApp: ACoS spikes, stockouts, automation triggers.",
    about:
      "Send Ann's alerts to WhatsApp numbers. Pick the services and accounts each number hears about, and add as many numbers as your team needs.",
    capabilities: [
      "Send alerts for the services you choose",
      "Route each number to the accounts it cares about",
      "Pause a number without losing its setup",
    ],
    dataUsed: ["Your phone number (verified once)", "Alert titles and key numbers"],
    status: "live",
    featured: true,
    popularity: 96,
    multi: "number",
  },
  {
    id: "workspace-ai",
    name: "Workspace AI",
    category: "chat",
    blurb: "Chat with Ann where your team works: Slack, Teams, Google Chat and more.",
    about:
      "Add Ann as a bot to the chat tools your team already uses. Alerts, answers and approvals arrive in your channels, and you can connect more than one workspace.",
    capabilities: [
      "Post alerts in the channels you pick",
      "Answer questions when mentioned",
      "Collect approvals for suggested changes",
    ],
    dataUsed: ["Channel names you choose", "Messages that mention Ann", "Store metrics in answers"],
    status: "live",
    featured: true,
    popularity: 92,
    isNew: true,
    multi: "workspace",
  },
];

/** Coming soon, by category: [name, blurb]. Real tool names; tiles show a letter, never their logos. */
const SOON: Record<IntegrationCategory, [string, string][]> = {
  ai: [
    ["Gemini", "Ask Ann about your stores from Gemini."],
    ["Microsoft Copilot", "Bring Ann's numbers into Copilot chats."],
    ["Perplexity", "Ground Perplexity answers in your store data."],
    ["Cursor", "Query marketplace data while you build."],
    ["Mistral Le Chat", "Ann's insights inside Le Chat."],
  ],
  chat: [
    ["Telegram", "Alerts and answers in Telegram chats."],
    ["Facebook Messenger", "Get alerts in Messenger."],
    ["SMS", "Text alerts to any phone."],
    ["Signal", "Private alerts on Signal."],
    ["Webex", "Ann in Webex spaces."],
  ],
  marketplaces: [
    ["Shopify", "Sync orders, products and inventory from Shopify."],
    ["eBay", "Bring eBay sales into one view."],
    ["Etsy", "Track Etsy listings and orders."],
    ["Target Plus", "Target Plus sales and catalog."],
    ["Wayfair", "Wayfair orders and product data."],
    ["BigCommerce", "BigCommerce orders and products."],
    ["WooCommerce", "WooCommerce store data."],
    ["Mercado Libre", "Mercado Libre sales across regions."],
    ["Flipkart", "Flipkart orders and listings."],
    ["Zalando", "Zalando partner sales."],
  ],
  ads: [
    ["Google Ads", "Search and Shopping campaigns next to Amazon Ads."],
    ["Meta Ads", "Facebook and Instagram ad spend and results."],
    ["TikTok Ads", "TikTok campaign performance."],
    ["Microsoft Advertising", "Bing search ads alongside the rest."],
    ["Pinterest Ads", "Pinterest campaign results."],
    ["Criteo", "Retail media on Criteo."],
    ["Skai", "Import Skai campaign data."],
    ["Pacvue", "Bring Pacvue history across."],
    ["The Trade Desk", "Programmatic spend and reach."],
  ],
  analytics: [
    ["Google Analytics 4", "Site traffic next to marketplace sales."],
    ["Looker Studio", "Send Ann's metrics to Looker Studio."],
    ["Power BI", "Anarix data in Power BI reports."],
    ["Tableau", "Anarix data in Tableau."],
    ["Mixpanel", "Product analytics alongside sales."],
    ["Amplitude", "Join Amplitude events to revenue."],
    ["Metabase", "Query Anarix data in Metabase."],
    ["Triple Whale", "Blend DTC and marketplace numbers."],
  ],
  warehouses: [
    ["BigQuery", "Export every metric to BigQuery."],
    ["Snowflake", "Sync Anarix tables to Snowflake."],
    ["Amazon Redshift", "Load data into Redshift."],
    ["Databricks", "Anarix data in your lakehouse."],
    ["PostgreSQL", "Write to your own Postgres."],
    ["Amazon S3", "Daily exports to an S3 bucket."],
    ["Azure Synapse", "Sync to Azure Synapse."],
  ],
  sheets: [
    ["Google Sheets", "Live tables in Google Sheets."],
    ["Microsoft Excel", "Refreshable Excel exports."],
    ["Airtable", "Push products and campaigns to Airtable."],
    ["Notion", "Ann's weekly brief in Notion."],
    ["Google Drive", "Save reports to Drive."],
    ["Dropbox", "Save reports to Dropbox."],
    ["OneDrive", "Save reports to OneDrive."],
    ["Coda", "Anarix data in Coda docs."],
  ],
  crm: [
    ["HubSpot", "Revenue context on HubSpot records."],
    ["Salesforce", "Account-level sales in Salesforce."],
    ["Zendesk", "Order context on support tickets."],
    ["Intercom", "Customer context in Intercom."],
    ["Gorgias", "Order and product data in Gorgias."],
    ["Freshdesk", "Store context for Freshdesk agents."],
    ["Pipedrive", "Sales numbers on Pipedrive deals."],
  ],
  email: [
    ["Klaviyo", "Audiences from marketplace buyers."],
    ["Mailchimp", "Campaign results next to sales."],
    ["Attentive", "SMS results next to sales."],
    ["Postscript", "SMS campaigns and revenue."],
    ["Omnisend", "Email and SMS revenue."],
    ["Brevo", "Email results alongside the rest."],
    ["Outlook", "Ann's brief in your Outlook inbox."],
    ["Gmail", "Ann's brief in Gmail."],
  ],
  inventory: [
    ["ShipStation", "Shipments and delivery times."],
    ["ShipBob", "3PL inventory across warehouses."],
    ["Cin7", "Inventory and purchase orders."],
    ["Linnworks", "Multichannel stock levels."],
    ["SkuVault", "Warehouse stock in one place."],
    ["Flexport", "Inbound freight and ETAs."],
    ["Deliverr", "Fast-shipping inventory."],
    ["Extensiv", "3PL warehouse data."],
    ["Inventory Planner", "Forecasts and reorder points."],
  ],
  finance: [
    ["QuickBooks", "Send P&L and COGS to QuickBooks."],
    ["Xero", "Sync settlements to Xero."],
    ["NetSuite", "Marketplace revenue in NetSuite."],
    ["A2X", "Reconcile settlements with A2X."],
    ["Stripe", "Direct sales next to marketplaces."],
    ["PayPal", "PayPal revenue in one view."],
    ["Payoneer", "Marketplace payouts and fees."],
    ["Bill.com", "Supplier bills against COGS."],
  ],
  reviews: [
    ["Trustpilot", "Review trends beside sales."],
    ["Yotpo", "Reviews and UGC performance."],
    ["Bazaarvoice", "Ratings across retailers."],
    ["Instagram", "Social posts and product tags."],
    ["YouTube", "Video reach for your products."],
    ["Reddit", "Mentions of your brand."],
    ["Okendo", "Reviews from your storefront."],
  ],
  productivity: [
    ["Zapier", "Trigger Zaps from Ann's alerts."],
    ["Make", "Build scenarios on Anarix events."],
    ["n8n", "Self-hosted workflows on Anarix events."],
    ["Jira", "Turn alerts into Jira issues."],
    ["Asana", "Turn alerts into Asana tasks."],
    ["Trello", "Turn alerts into Trello cards."],
    ["Monday.com", "Alerts on monday boards."],
    ["Google Calendar", "Promotions and deadlines on your calendar."],
    ["Linear", "Turn alerts into Linear issues."],
    ["ClickUp", "Turn alerts into ClickUp tasks."],
    ["Webhooks", "Send any event to your own endpoint."],
  ],
};

const CAPS: Record<IntegrationCategory, string[]> = {
  ai: ["Answer questions about your stores", "Explain alerts in plain words"],
  chat: ["Send alerts where you chat", "Answer questions when asked"],
  marketplaces: ["Bring sales, orders and inventory into Anarix", "Show this channel in Glance and Profitability"],
  ads: ["Show spend and results next to marketplace ads", "Let automations and alerts watch these campaigns"],
  analytics: ["Send Anarix metrics to your reports", "Keep dashboards refreshed daily"],
  warehouses: ["Export every table on a schedule", "Keep history for your own models"],
  sheets: ["Send live tables and reports", "Refresh them on a schedule"],
  crm: ["Add order and revenue context to records", "Flag high-value customers"],
  email: ["Share audiences and results", "Show campaign revenue beside sales"],
  inventory: ["Sync stock and shipments", "Warn Ann about stockouts sooner"],
  finance: ["Sync settlements, fees and COGS", "Keep P&L in step with your books"],
  reviews: ["Watch ratings and mentions", "Raise alerts on sudden drops"],
  productivity: ["Turn alerts into tasks", "Trigger workflows on Anarix events"],
};

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const SOON_LIST: CatalogIntegration[] = (Object.keys(SOON) as IntegrationCategory[]).flatMap((category) =>
  SOON[category].map(([name, blurb], i) => ({
    id: slug(name),
    name,
    category,
    blurb,
    about: `${name} for Anarix is on the way. ${blurb} Tap Notify me and we'll tell you the day it's ready.`,
    capabilities: CAPS[category],
    dataUsed: ["Only what this integration needs; you'll review it before connecting"],
    status: "soon" as const,
    // a stable, varied order for Popular and New
    popularity: 80 - i * 6 - (name.length % 5),
    isNew: i === 0,
  }))
);

export const INTEGRATIONS: CatalogIntegration[] = [...LIVE, ...SOON_LIST];

export const getIntegrationById = (id: string) => INTEGRATIONS.find((i) => i.id === id);

/** "Connect another number" / "account" / "workspace". */
export const anotherLabel = (multi?: MultiKind) => `Connect another ${multi ?? "account"}`;
