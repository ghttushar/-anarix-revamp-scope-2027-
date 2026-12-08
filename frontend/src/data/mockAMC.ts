/**
 * Amazon Marketing Cloud mock data: the same shapes the old app's AMC API returned, trimmed to what the screens show.
 * Mutable state (runs, schedules, audiences, requests, the selected instance) lives in lib/amc/store.ts.
 */

/** Ad types a query works on; a query's tags decide which campaign types it can be narrowed to. */
export type AmcTag = "SP" | "SB" | "SD" | "DSP";
/** Campaign groups. A path-to-conversion query with DSP splits DSP campaigns into DSP / OLV / STV. */
export type AmcGroup = "SP" | "SB" | "SD" | "DSP" | "OLV" | "STV";
export type AmcQueryKind = "data" | "audience";
export type AmcAccess = "default" | "custom";

export interface AmcAdsAccount {
  id: string;
  name: string;
}

export interface AmcDspAccount {
  id: string;
  name: string;
}

export type AmcInstanceRequestStatus = "INITIATED" | "IN PROGRESS" | "AMAZON PROCESSING";

export interface AmcInstance {
  instanceId: string;
  instanceName: string;
  /** The account name Amazon shows for the instance. */
  customerCanonicalName: string;
  adsAccountId: string;
  instanceType: "STANDARD" | "SANDBOX";
  creationDatetime: string;
  creationStatus: string;
  amcAccountId: string;
  dspAdvertiserId: string;
}

export interface AmcQueryDef {
  id: string;
  workflowId: string;
  title: string;
  description: string;
  tags: AmcTag[];
  kind: AmcQueryKind;
  access: AmcAccess;
  /** Custom queries are built for one instance; default ones are on every instance. */
  instanceId?: string;
  /** Built-in questions Aan offers on the query's report (the old app's GPT prompts). */
  prompts: { title: string; answer: string }[];
}

export interface AmcCustomRequest {
  id: string;
  instanceId: string;
  kind: AmcQueryKind;
  title: string;
  description: string;
  /** When the user is available to be contacted. */
  contactAt: string;
  status: string;
  createdAt: string;
}

export interface AmcCampaign {
  campaignId: string;
  campaignName: string;
}

export interface AmcIncludedCampaign {
  id: string;
  campaignType: AmcTag;
  campaignGroup: AmcGroup;
  campaignName: string;
}

export interface AmcExecution {
  executionId: string;
  instanceId: string;
  workflowId: string;
  executionName: string;
  timeWindowStart: string;
  timeWindowEnd: string;
  timeWindowTimeZone: string;
  executionCategory: "AD_HOC" | "SCHEDULED";
  status: string;
  statusReason?: string;
  creationTime: string;
  includedCampaigns: AmcIncludedCampaign[];
}

export type AmcFrequency = "Daily" | "Weekly";
export type AmcDay = "Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday";

export interface AmcSchedule {
  id: string;
  instanceId: string;
  workflowId: string;
  scheduleName: string;
  scheduleFrequency: AmcFrequency;
  scheduleStartDay?: AmcDay;
  /** Hour of the day, 0–23, in the schedule's time zone. */
  scheduleTime: number;
  scheduleTimezone: string;
  scheduleStatus: boolean;
  includedCampaigns: AmcIncludedCampaign[];
}

export interface AmcCreatedAudience {
  id: string;
  instanceId: string;
  queryId: string;
  audienceExecutionName: string;
  description: string;
  timeWindowStart: string;
  timeWindowEnd: string;
  creationTime: string;
  audienceCount: number | null;
  audienceExecutionStatus: string;
  updatedAt: string;
  isAutoAdjustDateEnabled: boolean;
}

export const AMC_TIMEZONES = [{ value: "America/Los_Angeles", label: "PST" }];

/** Marks a path-to-conversion workflow: only those split DSP campaigns into groups. */
export const PTC_IDENTIFIER = "anarix_path_to_conversion";
export const isPTC = (workflowId: string) => workflowId.toLowerCase().includes(PTC_IDENTIFIER);

export const AMC_TAG_LABEL: Record<AmcTag, string> = {
  SP: "Sponsored Products (SP)",
  SB: "Sponsored Brands (SB)",
  SD: "Sponsored Display (SD)",
  DSP: "Demand Side Platform (DSP)",
};

/** Which groups each campaign type can be filed under. */
export const AMC_GROUPS: Record<AmcTag, AmcGroup[]> = {
  SP: ["SP"],
  SB: ["SB"],
  SD: ["SD"],
  DSP: ["DSP", "OLV", "STV"],
};

export const amcAdsAccounts: AmcAdsAccount[] = [
  { id: "ads-1", name: "Anarix Home · US" },
  { id: "ads-2", name: "Anarix Kitchen · US" },
  { id: "ads-3", name: "Glow Labs · CA" },
];

export const amcDspAccounts: AmcDspAccount[] = [
  { id: "dsp-1", name: "Anarix DSP · US" },
  { id: "dsp-2", name: "Anarix DSP · CA" },
];

export const amcInstances: AmcInstance[] = [
  { instanceId: "amcxk3p9q2a", instanceName: "anarix-home-main", customerCanonicalName: "Anarix Home", adsAccountId: "ads-1", instanceType: "STANDARD", creationDatetime: "2025-03-14T10:22:00Z", creationStatus: "COMPLETED", amcAccountId: "AMC-41827", dspAdvertiserId: "5839201746" },
  { instanceId: "amcbn7r4t8w", instanceName: "anarix-home-sandbox", customerCanonicalName: "Anarix Home", adsAccountId: "ads-1", instanceType: "SANDBOX", creationDatetime: "2025-06-02T08:05:00Z", creationStatus: "COMPLETED", amcAccountId: "AMC-41827", dspAdvertiserId: "5839201746" },
  { instanceId: "amcq2v6m1zd", instanceName: "anarix-kitchen-main", customerCanonicalName: "Anarix Kitchen", adsAccountId: "ads-2", instanceType: "STANDARD", creationDatetime: "2025-09-19T15:40:00Z", creationStatus: "COMPLETED", amcAccountId: "AMC-52190", dspAdvertiserId: "6120934875" },
];

const p = (title: string, answer: string) => ({ title, answer });

export const amcQueryDefs: AmcQueryDef[] = [
  {
    id: "q-ptc", workflowId: "anarix_path_to_conversion_v3", kind: "data", access: "default", tags: ["SP", "SB", "SD", "DSP"],
    title: "Path to Conversion",
    description: "The order of ad touches shoppers see before they buy, and which paths convert best across Sponsored Ads and DSP.",
    prompts: [
      p("Which path converts best?", "The strongest path is SB → SP: 9.8% of shoppers who saw that pair bought, against 3.1% for SP alone. Paths that start with a Sponsored Brands touch convert about 2.4× better than ones that start with SP."),
      p("Where should I add DSP?", "DSP works best as the first touch. Paths that open with DSP and close with SP convert at 7.2%, while DSP as the last touch converts at 2.6%. Try shifting DSP budget to upper-funnel line items."),
      p("Summarise this report", "Most purchases (61%) came after two or more ad touches. Multi-touch paths with Sponsored Brands lead on conversion rate; single SP touches carry volume but convert lowest."),
    ],
  },
  {
    id: "q-ntb", workflowId: "anarix_new_to_brand_v2", kind: "data", access: "default", tags: ["SP", "SB"],
    title: "New-to-Brand by Campaign",
    description: "How many of each campaign's buyers had not bought from your brand in the past 12 months.",
    prompts: [
      p("Which campaigns bring the most new buyers?", "Brand Video – Blender and SB Headline – Kitchen lead, with 72% and 68% new-to-brand orders. Your exact-match SP campaigns sit near 31%."),
      p("Summarise this report", "Across the period 48% of attributed orders were new-to-brand. Sponsored Brands drives new buyers; Sponsored Products mostly converts existing customers."),
    ],
  },
  {
    id: "q-overlap", workflowId: "anarix_sa_dsp_overlap_v1", kind: "data", access: "default", tags: ["SP", "DSP"],
    title: "Sponsored Ads and DSP Overlap",
    description: "How many shoppers were reached by Sponsored Ads only, DSP only, or both — and how each group converts.",
    prompts: [
      p("Does overlap help conversion?", "Yes. Shoppers reached by both converted at 6.4%, against 2.9% for Sponsored Ads only and 0.8% for DSP only."),
      p("Summarise this report", "14% of reached shoppers saw both channels, but they account for 37% of purchases."),
    ],
  },
  {
    id: "q-freq", workflowId: "anarix_frequency_distribution_v1", kind: "data", access: "default", tags: ["DSP"],
    title: "Frequency Distribution",
    description: "How many times shoppers saw your DSP ads, and the conversion rate at each frequency.",
    prompts: [
      p("What's the best frequency?", "Conversion climbs up to 5–6 impressions (4.1%) and then flattens; above 10 it falls to 2.2%. A cap around 6 per week looks right."),
    ],
  },
  {
    id: "q-geo", workflowId: "anarix_geo_performance_v1", kind: "data", access: "default", tags: ["SD"],
    title: "Sponsored Display Geo Performance",
    description: "Sponsored Display reach and purchases by state, to spot regions that under-deliver.",
    prompts: [p("Summarise this report", "California, Texas and New York drive 41% of purchases. Midwest states reach well but convert below average.")],
  },
  {
    id: "q-custom-1", workflowId: "anarix_custom_repeat_buyers_v1", kind: "data", access: "custom", instanceId: "amcxk3p9q2a", tags: ["SP"],
    title: "Repeat Buyers by ASIN",
    description: "Built for you: which ASINs bring shoppers back for a second purchase within 60 days.",
    prompts: [p("Summarise this report", "Your refill packs lead repeat purchase: 34% of buyers came back within 60 days.")],
  },
  {
    id: "a-cart", workflowId: "anarix_audience_cart_abandoners_v1", kind: "audience", access: "default", tags: ["SP", "SD"],
    title: "Cart Abandoners",
    description: "Shoppers who added your products to cart in the window but did not buy.",
    prompts: [],
  },
  {
    id: "a-lapsed", workflowId: "anarix_audience_lapsed_buyers_v1", kind: "audience", access: "default", tags: ["SP", "SB"],
    title: "Lapsed Buyers",
    description: "Customers who bought before the window and have not bought since.",
    prompts: [],
  },
  {
    id: "a-viewers", workflowId: "anarix_audience_video_viewers_v1", kind: "audience", access: "default", tags: ["SB", "DSP"],
    title: "Video Completers",
    description: "Shoppers who watched at least 75% of your Sponsored Brands or DSP video ads.",
    prompts: [],
  },
  {
    id: "a-custom-1", workflowId: "anarix_audience_custom_highvalue_v1", kind: "audience", access: "custom", instanceId: "amcxk3p9q2a", tags: ["SP"],
    title: "High-Value Browsers",
    description: "Built for you: shoppers who viewed three or more premium ASINs without buying.",
    prompts: [],
  },
];

/** The account's Sponsored Ads and DSP campaigns (the "Campaign ID/Name" options when narrowing a run). */
export const amcCampaigns: Record<AmcTag, AmcCampaign[]> = {
  SP: [
    { campaignId: "301948572611", campaignName: "SP | Blender | Exact" },
    { campaignId: "301948572612", campaignName: "SP | Blender | Broad" },
    { campaignId: "301948572613", campaignName: "SP | Catch All Brand" },
    { campaignId: "301948572614", campaignName: "SP | Generic Keywords" },
    { campaignId: "301948572615", campaignName: "SP | Competitor ASINs" },
    { campaignId: "301948572616", campaignName: "SP | Refill Packs | Auto" },
  ],
  SB: [
    { campaignId: "402716385901", campaignName: "SB | Headline | Kitchen" },
    { campaignId: "402716385902", campaignName: "SB | Brand Video | Blender" },
    { campaignId: "402716385903", campaignName: "SB | Store Spotlight" },
  ],
  SD: [
    { campaignId: "503827164401", campaignName: "SD | Views Remarketing | 30d" },
    { campaignId: "503827164402", campaignName: "SD | Contextual | Kitchen" },
  ],
  DSP: [
    { campaignId: "604918273501", campaignName: "DSP | Prospecting | In-market" },
    { campaignId: "604918273502", campaignName: "DSP | OLV | Lifestyle" },
    { campaignId: "604918273503", campaignName: "DSP | STV | Holiday" },
    { campaignId: "604918273504", campaignName: "DSP | Retargeting | 14d" },
  ],
};

const I1 = "amcxk3p9q2a";
const I2 = "amcbn7r4t8w";
const I3 = "amcq2v6m1zd";

export const seedRequests: AmcCustomRequest[] = [
  { id: "r1", instanceId: I1, kind: "data", title: "Halo sales from SB video", description: "How much non-advertised ASIN revenue follows a Sponsored Brands video view?", contactAt: "2026-12-10T15:00:00Z", status: "IN PROGRESS", createdAt: "2026-12-01T10:00:00Z" },
  { id: "r2", instanceId: I1, kind: "audience", title: "Subscribe & Save candidates", description: "Shoppers who bought the same consumable three times in 90 days without subscribing.", contactAt: "2026-12-11T17:30:00Z", status: "INITIATED", createdAt: "2026-12-04T09:20:00Z" },
];

const inc = (campaignType: AmcTag, campaignGroup: AmcGroup, c: AmcCampaign): AmcIncludedCampaign => ({ id: c.campaignId, campaignType, campaignGroup, campaignName: c.campaignName });

export const seedExecutions: AmcExecution[] = [
  { executionId: "ex-1001", instanceId: I1, workflowId: "anarix_path_to_conversion_v3", executionName: "Path to Conversion Nov 2026", timeWindowStart: "2026-11-01T00:00:00Z", timeWindowEnd: "2026-11-30T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "AD_HOC", status: "SUCCEEDED", creationTime: "2026-12-02T09:14:00Z", includedCampaigns: [inc("SP", "SP", amcCampaigns.SP[0]), inc("DSP", "OLV", amcCampaigns.DSP[1])] },
  { executionId: "ex-1002", instanceId: I1, workflowId: "anarix_new_to_brand_v2", executionName: "NTB weekly", timeWindowStart: "2026-11-24T00:00:00Z", timeWindowEnd: "2026-11-30T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "SCHEDULED", status: "SUCCEEDED", creationTime: "2026-12-01T06:00:00Z", includedCampaigns: [] },
  { executionId: "ex-1003", instanceId: I1, workflowId: "anarix_sa_dsp_overlap_v1", executionName: "Overlap Q4", timeWindowStart: "2026-10-01T00:00:00Z", timeWindowEnd: "2026-12-06T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "AD_HOC", status: "RUNNING", creationTime: "2026-12-07T16:42:00Z", includedCampaigns: [] },
  { executionId: "ex-1004", instanceId: I1, workflowId: "anarix_frequency_distribution_v1", executionName: "Frequency holiday push", timeWindowStart: "2026-11-15T00:00:00Z", timeWindowEnd: "2026-12-05T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "AD_HOC", status: "FAILED", statusReason: "Aggregation threshold not met: too few shoppers in the window. Try a longer date range.", creationTime: "2026-12-06T11:08:00Z", includedCampaigns: [] },
  { executionId: "ex-1005", instanceId: I1, workflowId: "anarix_geo_performance_v1", executionName: "SD geo October", timeWindowStart: "2026-10-01T00:00:00Z", timeWindowEnd: "2026-10-31T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "AD_HOC", status: "SUCCEEDED", creationTime: "2026-11-03T13:30:00Z", includedCampaigns: [] },
  { executionId: "ex-1006", instanceId: I1, workflowId: "anarix_new_to_brand_v2", executionName: "NTB weekly", timeWindowStart: "2026-12-01T00:00:00Z", timeWindowEnd: "2026-12-07T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "SCHEDULED", status: "PENDING", creationTime: "2026-12-08T06:00:00Z", includedCampaigns: [] },
  { executionId: "ex-1007", instanceId: I1, workflowId: "anarix_custom_repeat_buyers_v1", executionName: "Repeat buyers H2", timeWindowStart: "2026-07-01T00:00:00Z", timeWindowEnd: "2026-11-30T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "AD_HOC", status: "SUCCEEDED", creationTime: "2026-12-03T08:12:00Z", includedCampaigns: [] },
  { executionId: "ex-2001", instanceId: I2, workflowId: "anarix_path_to_conversion_v3", executionName: "Sandbox PTC test", timeWindowStart: "2026-11-01T00:00:00Z", timeWindowEnd: "2026-11-14T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "AD_HOC", status: "SUCCEEDED", creationTime: "2026-11-16T12:00:00Z", includedCampaigns: [] },
  { executionId: "ex-3001", instanceId: I3, workflowId: "anarix_new_to_brand_v2", executionName: "Kitchen NTB Nov", timeWindowStart: "2026-11-01T00:00:00Z", timeWindowEnd: "2026-11-30T23:59:59Z", timeWindowTimeZone: "America/Los_Angeles", executionCategory: "AD_HOC", status: "SUCCEEDED", creationTime: "2026-12-02T10:00:00Z", includedCampaigns: [] },
];

export const seedSchedules: AmcSchedule[] = [
  { id: "sc-1", instanceId: I1, workflowId: "anarix_new_to_brand_v2", scheduleName: "NTB weekly", scheduleFrequency: "Weekly", scheduleStartDay: "Monday", scheduleTime: 6, scheduleTimezone: "America/Los_Angeles", scheduleStatus: true, includedCampaigns: [] },
  { id: "sc-2", instanceId: I1, workflowId: "anarix_path_to_conversion_v3", scheduleName: "PTC daily", scheduleFrequency: "Daily", scheduleTime: 2, scheduleTimezone: "America/Los_Angeles", scheduleStatus: true, includedCampaigns: [inc("SB", "SB", amcCampaigns.SB[1])] },
  { id: "sc-3", instanceId: I1, workflowId: "anarix_sa_dsp_overlap_v1", scheduleName: "Overlap monthly check", scheduleFrequency: "Weekly", scheduleStartDay: "Friday", scheduleTime: 22, scheduleTimezone: "America/Los_Angeles", scheduleStatus: false, includedCampaigns: [] },
  { id: "sc-4", instanceId: I3, workflowId: "anarix_new_to_brand_v2", scheduleName: "Kitchen NTB", scheduleFrequency: "Daily", scheduleTime: 5, scheduleTimezone: "America/Los_Angeles", scheduleStatus: true, includedCampaigns: [] },
];

export const seedAudiences: AmcCreatedAudience[] = [
  { id: "au-1", instanceId: I1, queryId: "a-cart", audienceExecutionName: "Cart abandoners Nov", description: "Remarketing pool for the holiday push.", timeWindowStart: "2026-11-01T00:00:00Z", timeWindowEnd: "2026-11-30T23:59:59Z", creationTime: "2026-12-01T09:00:00Z", audienceCount: 184200, audienceExecutionStatus: "SUCCEEDED", updatedAt: "2026-12-07T06:00:00Z", isAutoAdjustDateEnabled: true },
  { id: "au-2", instanceId: I1, queryId: "a-lapsed", audienceExecutionName: "Lapsed buyers 2026", description: "Win-back list.", timeWindowStart: "2026-01-01T00:00:00Z", timeWindowEnd: "2026-09-30T23:59:59Z", creationTime: "2026-10-02T14:00:00Z", audienceCount: 62750, audienceExecutionStatus: "SUCCEEDED", updatedAt: "2026-12-06T06:00:00Z", isAutoAdjustDateEnabled: false },
  { id: "au-3", instanceId: I1, queryId: "a-viewers", audienceExecutionName: "Video completers Q4", description: "Viewers of the Blender video.", timeWindowStart: "2026-10-01T00:00:00Z", timeWindowEnd: "2026-12-07T23:59:59Z", creationTime: "2026-12-08T08:30:00Z", audienceCount: null, audienceExecutionStatus: "PENDING", updatedAt: "2026-12-08T08:30:00Z", isAutoAdjustDateEnabled: true },
  { id: "au-4", instanceId: I1, queryId: "a-custom-1", audienceExecutionName: "High value browsers", description: "Premium line browsers.", timeWindowStart: "2026-11-01T00:00:00Z", timeWindowEnd: "2026-11-30T23:59:59Z", creationTime: "2026-12-02T11:45:00Z", audienceCount: null, audienceExecutionStatus: "FAILED", updatedAt: "2026-12-02T12:10:00Z", isAutoAdjustDateEnabled: false },
];
