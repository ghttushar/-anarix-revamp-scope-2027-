export interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  category: "campaign" | "targeting";
}

export interface RuleCondition {
  id: string;
  metric: string;
  operator: string;
  /** absolute, percentage, or relative to a target ("tacos_target" = × TACoS target, "troas" = × target ROAS…). */
  valueType: string;
  value: number;
  maxValue?: number;
}

export interface RuleAction {
  type: string;
  value: number;
}

export interface RuleCriteria {
  id: string;
  priority: number;
  name: string;
  conditions: RuleCondition[];
  action: RuleAction;
}

export interface AppliedRule {
  id: string;
  name: string;
  ruleType: string;
  entitiesCount: number;
  entityLabel: string;
  frequency: string;
  lastRun: string;
  status: "active" | "paused" | "draft" | "ended";
}

/**
 * Rule types (what a rule acts on): the cards on the Rules home. Each type has its own templates (ruleTypeTemplates);
 * a type with none starts from a blank form. Mirrors the live app's nine types.
 */
export const ruleTypes: RuleTemplate[] = [
  { id: "inventory", name: "Inventory Rule", description: "Rules based on inventory levels", category: "campaign" },
  { id: "placement", name: "Placement Rule", description: "Rules based on placement-specific criteria", category: "campaign" },
  { id: "state-change", name: "State Change Rule", description: "Rules for automatic state transitions", category: "campaign" },
  { id: "budget", name: "Budget Rule", description: "Rules based on budget allocation and spending", category: "campaign" },
  { id: "bidding-strategy", name: "Bidding Strategy Rule", description: "Rules for automated bidding strategy adjustments", category: "campaign" },
  { id: "bidder", name: "Bidder Rule", description: "Rules for bid management and optimization", category: "campaign" },
  { id: "keyword-harvesting", name: "Keyword Harvesting Rule", description: "Rules for keyword harvesting and optimization", category: "campaign" },
  { id: "keyword", name: "Keyword Rule", description: "Rules for keyword-level targeting and optimization", category: "targeting" },
  { id: "target", name: "Target Rule", description: "Rules for target-level optimization", category: "targeting" },
];
/** The rule types, under their older name (the rule canvas keys its presets by type id). */
export const ruleTemplates = ruleTypes;

/** A template inside a rule type: a named starting point whose criteria prefill the rule form. */
export interface RuleTypeTemplate {
  id: string;
  typeId: string;
  name: string;
  description: string;
  lookback: string;
  criteria: Omit<RuleCriteria, "id" | "priority">[];
}

type CondSeed = [metric: string, operator: string, valueType: string, value: number];
let seedN = 0;
const cr = (name: string, action: string, actionValue: number, ...conds: CondSeed[]): Omit<RuleCriteria, "id" | "priority"> => ({
  name,
  action: { type: action, value: actionValue },
  conditions: conds.map(([metric, operator, valueType, value]) => ({ id: `seed-${++seedN}`, metric, operator, valueType, value })),
});

/** The bidder templates share one set of performance buckets; only how far each moves the bid differs. */
const bidderCriteria = (moves: number[]) => {
  const [hpLtHc, hpLtLc, hpHtHc, hpHtLc, apHt, apLt, ppHt, ppLt, wLs, npHs, npLs] = moves;
  return [
    cr("High performing · low traffic, high conversion", "increase_bid_percent", hpLtHc, ["roas", "greater_equal", "troas", 1], ["cvr", "greater_equal", "avg_cvr", 1], ["clicks", "less_equal", "avg_clicks", 1]),
    cr("High performing · low traffic, low conversion", "increase_bid_percent", hpLtLc, ["roas", "greater_equal", "troas", 1], ["cvr", "less_than", "avg_cvr", 1], ["clicks", "less_equal", "avg_clicks", 1]),
    cr("High performing · high traffic, high conversion", "increase_bid_percent", hpHtHc, ["roas", "greater_equal", "troas", 1], ["cvr", "greater_equal", "avg_cvr", 1], ["clicks", "greater_than", "avg_clicks", 1]),
    cr("High performing · high traffic, low conversion", "increase_bid_percent", hpHtLc, ["roas", "greater_equal", "troas", 1], ["cvr", "less_than", "avg_cvr", 1], ["clicks", "greater_than", "avg_clicks", 1]),
    cr("Average performing · high traffic", "decrease_bid_percent", apHt, ["roas", "less_than", "troas", 1], ["roas", "greater_equal", "troas_30", 1], ["clicks", "greater_than", "avg_clicks", 1]),
    cr("Average performing · low traffic", "increase_bid_percent", apLt, ["roas", "less_than", "troas", 1], ["roas", "greater_equal", "troas_30", 1], ["clicks", "less_equal", "avg_clicks", 1]),
    cr("Poor performing · high traffic", "decrease_bid_percent", ppHt, ["roas", "greater_than", "absolute", 0], ["roas", "less_than", "troas_30", 1], ["clicks", "greater_than", "avg_clicks", 1]),
    cr("Poor performing · low traffic", "increase_bid_percent", ppLt, ["roas", "greater_than", "absolute", 0], ["roas", "less_than", "troas_30", 1], ["clicks", "less_equal", "avg_clicks", 1]),
    cr("Wasted ad spend · high spend", "pause", 0, ["roas", "equals", "absolute", 0], ["spend", "greater_equal", "asp_35", 1], ["clicks", "greater_equal", "absolute", 30]),
    cr("Wasted ad spend · low spend", "increase_bid_percent", wLs, ["roas", "equals", "absolute", 0], ["spend", "less_than", "asp_35", 1], ["clicks", "greater_equal", "absolute", 10]),
    cr("Non performing · high ad spend", "decrease_bid_percent", npHs, ["roas", "equals", "absolute", 0], ["clicks", "less_than", "absolute", 30], ["spend", "greater_than", "asp_35", 1]),
    cr("Non performing · low ad spend", "increase_bid_percent", npLs, ["roas", "equals", "absolute", 0], ["clicks", "less_than", "absolute", 30], ["spend", "less_than", "asp_35", 1]),
  ];
};

export const ruleTypeTemplates: RuleTypeTemplate[] = [
  {
    id: "inventory-intelligence", typeId: "inventory", name: "Inventory Intelligence Protection", lookback: "7",
    description: "Protect profit and inventory health by pausing risky ASINs",
    criteria: [
      cr("Out of stock", "pause", 0, ["fba_inventory", "less_equal", "absolute", 0]),
      cr("Critical low stock", "pause", 0, ["fba_inventory", "less_than", "absolute", 7]),
      cr("Very low inventory units", "pause", 0, ["fba_inventory", "less_than", "absolute", 20]),
      cr("Unprofitable advertising", "pause", 0, ["net_profit", "less_than", "absolute", 0]),
      cr("Extreme TACOS inefficiency", "pause", 0, ["tacos", "greater_than", "tacos_target", 1.5]),
      cr("Stock recovered and profitable", "enable", 0, ["fba_inventory", "greater_than", "absolute", 20], ["fba_inventory", "greater_equal", "absolute", 14], ["net_profit", "greater_equal", "absolute", 0]),
    ],
  },
  {
    id: "placement-intelligence", typeId: "placement", name: "Amazon Placement Optimization Intelligence", lookback: "7",
    description: "Optimize Amazon placement multipliers based on statistical confidence and ROAS efficiency",
    criteria: [
      cr("Top of search · increase multiplier", "increase_multiplier", 15, ["roas", "greater_equal", "troas", 1.1]),
      cr("Top of search · hold", "hold_multiplier", 0, ["roas", "greater_equal", "troas", 0.9], ["roas", "less_than", "troas", 1.1]),
      cr("Top of search · reduce multiplier", "decrease_multiplier", 15, ["roas", "less_than", "troas", 0.9]),
      cr("Rest of search · increase multiplier", "increase_multiplier", 10, ["roas", "greater_equal", "troas", 1.1]),
      cr("Rest of search · reduce multiplier", "decrease_multiplier", 10, ["roas", "less_than", "troas", 0.9]),
      cr("Product page · increase multiplier", "increase_multiplier", 5, ["roas", "greater_equal", "troas", 1.1]),
      cr("Product page · reduce multiplier", "decrease_multiplier", 10, ["roas", "less_than", "troas", 0.9]),
    ],
  },
  {
    id: "campaign-state-intelligence", typeId: "state-change", name: "Campaign State Intelligence", lookback: "7",
    description: "Enable or pause campaigns based on statistical confidence and ROAS efficiency",
    criteria: [
      cr("Proven inefficiency · pause", "pause", 0, ["roas", "less_than", "absolute", 0.5], ["ad_units", "greater_equal", "absolute", 1]),
      cr("High traffic, no conversion · pause", "pause", 0, ["ad_units", "equals", "absolute", 0]),
      cr("Sustained underperformance · pause", "pause", 0, ["roas", "less_than", "absolute", 0.7]),
      cr("Efficiency recovery · enable", "enable", 0, ["roas", "greater_equal", "absolute", 1]),
      cr("Early positive signal · enable", "enable", 0, ["ad_units", "greater_equal", "absolute", 1], ["roas", "greater_equal", "absolute", 1.2]),
      cr("Sustained recovery · enable", "enable", 0, ["roas", "greater_equal", "absolute", 0.9]),
    ],
  },
  {
    id: "advanced-budget", typeId: "budget", name: "Advanced Budget Optimization", lookback: "7",
    description: "Scale or correct budgets based on campaign maturity, efficiency and budget demand",
    criteria: [
      cr("Insufficient campaign history · hold", "hold_budget", 0, ["days_since_start", "less_than", "absolute", 7]),
      cr("High efficiency + high budget demand", "increase_budget_percent", 50, ["days_since_start", "greater_equal", "absolute", 7], ["acos", "less_equal", "tacos_target", 0.5], ["oob_pct", "greater_equal", "absolute", 50]),
      cr("Strong efficiency + high budget demand", "increase_budget_percent", 25, ["days_since_start", "greater_equal", "absolute", 7], ["acos", "less_equal", "tacos_target", 0.8], ["oob_pct", "greater_equal", "absolute", 30]),
      cr("Efficient + moderate budget demand", "increase_budget_percent", 10, ["days_since_start", "greater_equal", "absolute", 7], ["acos", "less_equal", "tacos_target", 1], ["oob_pct", "greater_equal", "absolute", 15]),
      cr("Extreme inefficiency · reduce budget", "decrease_budget_percent", 30, ["days_since_start", "greater_equal", "absolute", 7], ["acos", "greater_equal", "tacos_target", 2]),
      cr("High inefficiency · reduce budget", "decrease_budget_percent", 15, ["days_since_start", "greater_equal", "absolute", 7], ["acos", "greater_equal", "tacos_target", 1.5]),
      cr("Slightly above target · hold", "hold_budget", 0, ["days_since_start", "greater_equal", "absolute", 7], ["acos", "greater_than", "tacos_target", 1], ["oob_pct", "less_than", "absolute", 15]),
    ],
  },
  {
    id: "bidder-conservative", typeId: "bidder", name: "Conservative Bidder", lookback: "7",
    description: "Gradually raises or lowers keyword bids on performance to improve efficiency and control spend",
    criteria: bidderCriteria([4, 3, 5, 3, 3, 3, 5, 2, 1, 6, 4]),
  },
  {
    id: "bidder-moderate", typeId: "bidder", name: "Moderate Bidder", lookback: "7",
    description: "Adjusts keyword bids on performance to balance growth and efficiency",
    criteria: bidderCriteria([6, 5, 7, 5, 6, 5, 7, 4, 2, 8, 6]),
  },
  {
    id: "bidder-aggressive", typeId: "bidder", name: "Aggressive Bidder", lookback: "7",
    description: "Moves keyword bids quickly on performance to maximize growth and visibility",
    criteria: bidderCriteria([9, 8, 10, 8, 9, 7, 10, 5, 3, 10, 8]),
  },
];

export const templatesOf = (typeId: string) => ruleTypeTemplates.filter((t) => t.typeId === typeId);

export const metricOptions = [
  { value: "acos", label: "ACOS" },
  { value: "roas", label: "ROAS" },
  { value: "cpc", label: "CPC" },
  { value: "ctr", label: "CTR" },
  { value: "cvr", label: "CVR" },
  { value: "impressions", label: "Impressions" },
  { value: "clicks", label: "Clicks" },
  { value: "spend", label: "Spend" },
  { value: "sales", label: "Sales" },
  { value: "orders", label: "Orders" },
  { value: "ad_units", label: "Ad units sold" },
  { value: "tacos", label: "TACOS" },
  { value: "net_profit", label: "Net profit" },
  { value: "fba_inventory", label: "FBA inventory" },
  { value: "days_since_start", label: "Days since campaign start" },
  { value: "oob_pct", label: "Out of budget %" },
];

/** What a condition's value is measured against. */
export const valueTypeOptions = [
  { value: "absolute", label: "Absolute" },
  { value: "percentage", label: "Percentage" },
  { value: "tacos_target", label: "× TACoS target" },
  { value: "troas", label: "× Target ROAS" },
  { value: "troas_30", label: "× 30% of target ROAS" },
  { value: "avg_cvr", label: "× Avg CVR" },
  { value: "avg_clicks", label: "× Avg clicks" },
  { value: "asp_35", label: "× 35% of ASP" },
];

export const operatorOptions = [
  { value: "greater_than", label: "Greater than" },
  { value: "less_than", label: "Less than" },
  { value: "greater_equal", label: "Greater than or equal" },
  { value: "less_equal", label: "Less than or equal" },
  { value: "equals", label: "Equals" },
  { value: "between", label: "Between" },
];

export const actionOptions = [
  { value: "set_bid", label: "Set bid to" },
  { value: "increase_bid_percent", label: "Increase bid by %" },
  { value: "decrease_bid_percent", label: "Decrease bid by %" },
  { value: "increase_bid_amount", label: "Increase Bid by $" },
  { value: "decrease_bid_amount", label: "Decrease Bid by $" },
  { value: "pause", label: "Pause" },
  { value: "enable", label: "Enable" },
  { value: "set_budget", label: "Set budget to" },
  { value: "increase_budget_percent", label: "Increase budget by %" },
  { value: "decrease_budget_percent", label: "Decrease budget by %" },
  { value: "hold_budget", label: "Hold budget" },
  { value: "increase_multiplier", label: "Increase placement multiplier by %" },
  { value: "decrease_multiplier", label: "Decrease placement multiplier by %" },
  { value: "hold_multiplier", label: "Hold placement multiplier" },
];
/** Actions with no amount. */
export const NO_AMOUNT_ACTIONS = ["pause", "enable", "hold_budget", "hold_multiplier"];

export const lookbackOptions = [
  { value: "3", label: "Last 3 days" },
  { value: "7", label: "Last 7 days" },
  { value: "14", label: "Last 14 days" },
  { value: "30", label: "Last 30 days" },
  { value: "60", label: "Last 60 days" },
];

export const frequencyOptions = [
  { value: "not_set", label: "Not Set" },
  { value: "hourly", label: "Hourly" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

export const dateRangeOptions = [
  { value: "not_set", label: "Not Set" },
  { value: "last_7", label: "Last 7 days" },
  { value: "last_14", label: "Last 14 days" },
  { value: "last_30", label: "Last 30 days" },
  { value: "custom", label: "Custom" },
];

export const suggestionChips = [
  "Find underperforming products to optimize",
  "Pause keywords with high ACOS and low conversions",
  "Increase bids on top-performing search terms",
  "Reduce budget on campaigns with declining ROAS",
  "Harvest converting search terms from auto campaigns",
  "Adjust bids based on time-of-day performance",
];

/** An applied rule by id. */
export const ruleById = (id: string | undefined) => appliedRules.find((r) => r.id === id);

export const appliedRules: AppliedRule[] = [
  { id: "ar-1", name: "High ACOS Bid Reducer", ruleType: "Keyword Rule", entitiesCount: 142, entityLabel: "keywords", frequency: "Daily", lastRun: "2026-03-08 14:30", status: "active" },
  { id: "ar-2", name: "Low ROAS Pauser", ruleType: "Campaign Rule", entitiesCount: 8, entityLabel: "campaigns", frequency: "Daily", lastRun: "2026-03-08 14:30", status: "active" },
  { id: "ar-3", name: "Search Term Harvester", ruleType: "Keyword Harvesting Rule", entitiesCount: 24, entityLabel: "campaigns", frequency: "Weekly", lastRun: "2026-03-07 08:00", status: "active" },
  { id: "ar-4", name: "Budget Cap Protection", ruleType: "Budget Rule", entitiesCount: 15, entityLabel: "campaigns", frequency: "Hourly", lastRun: "2026-03-08 15:00", status: "active" },
  { id: "ar-5", name: "Zero Converter Pauser", ruleType: "Target Rule", entitiesCount: 312, entityLabel: "targets", frequency: "Daily", lastRun: "2026-03-08 14:30", status: "paused" },
  { id: "ar-6", name: "Winner Bid Booster", ruleType: "Bidder Rule", entitiesCount: 67, entityLabel: "keywords", frequency: "Daily", lastRun: "2026-03-08 14:30", status: "draft" },
  { id: "ar-7", name: "Placement Bid Modifier", ruleType: "Placement Rule", entitiesCount: 5, entityLabel: "campaigns", frequency: "Weekly", lastRun: "2026-03-04 08:00", status: "active" },
  { id: "ar-8", name: "Inventory Sync Rule", ruleType: "Inventory Rule", entitiesCount: 189, entityLabel: "products", frequency: "Daily", lastRun: "2026-03-08 06:00", status: "active" },
  { id: "ar-9", name: "SOV Threshold Alert", ruleType: "Share of Voice Rule", entitiesCount: 12, entityLabel: "brands", frequency: "Daily", lastRun: "", status: "draft" },
  { id: "ar-10", name: "Auto-Pause Low CTR", ruleType: "Campaign Rule", entitiesCount: 22, entityLabel: "campaigns", frequency: "Daily", lastRun: "", status: "draft" },
  { id: "ar-11", name: "Holiday Promo Bidder", ruleType: "Bidder Rule", entitiesCount: 18, entityLabel: "campaigns", frequency: "Daily", lastRun: "2025-12-26 09:00", status: "ended" },
  { id: "ar-12", name: "Black Friday Budget Boost", ruleType: "Budget Rule", entitiesCount: 9, entityLabel: "campaigns", frequency: "Hourly", lastRun: "2025-11-30 23:00", status: "ended" },
];
