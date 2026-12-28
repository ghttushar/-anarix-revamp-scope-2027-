/**
 * The rule canvas's model and its mock "Ann" brain.
 *
 * A rule is five blocks, read left to right: WHEN (schedule) → APPLIES TO (scope) → IF (conditions) → THEN (actions)
 * → GUARDRAILS. `understand()` turns a sentence into changes to those blocks (keyword / regex matching, no model),
 * `draftFromTemplate()` presets them for each template, and `dryRun()` previews what the rule would change today.
 */
import { hash, pick, rng } from "./mockRuleHistory";
import { ruleTemplates } from "./mockRules";

export type BlockKey = "when" | "scope" | "if" | "then" | "guard";
export type Frequency = "hourly" | "daily" | "weekly";
export type Days = "all" | "weekdays" | "weekends";
export type AdType = "SP" | "SB" | "SD";
export type Entity = "keywords" | "targets" | "campaigns" | "products" | "search terms";
export type Operator = "gt" | "lt" | "gte" | "lte" | "between" | "eq";
export type Unit = "%" | "$" | "x" | "days" | "";
export type ActionType =
  | "lower_bid" | "raise_bid" | "set_bid"
  | "pause" | "enable"
  | "raise_budget" | "lower_budget" | "set_budget"
  | "harvest" | "switch_strategy";

export interface Condition {
  id: string;
  metric: string;
  operator: Operator;
  value: number;
  maxValue?: number;
}
export interface Action {
  id: string;
  type: ActionType;
  value?: number;
  unit?: "%" | "$";
}
export interface RuleDraft {
  name: string;
  templateId?: string;
  schedule: { frequency?: Frequency; time?: string; days: Days };
  scope: { adTypes: AdType[]; entity?: Entity; campaignMatch?: string };
  lookbackDays?: number;
  logic: "all" | "any";
  conditions: Condition[];
  actions: Action[];
  guardrails: { minBid?: number; maxBid?: number; maxBudget?: number; maxChangesPerWeek?: number; cooldownDays?: number };
}

/* ----------------------------------------------------------------- vocabulary */
export interface MetricDef { key: string; label: string; unit: Unit; aliases: string[]; plural?: boolean; high: number; low: number }
export const METRICS: MetricDef[] = [
  { key: "acos", label: "ACOS", unit: "%", aliases: ["acos"], high: 35, low: 15 },
  { key: "roas", label: "ROAS", unit: "x", aliases: ["roas", "return on ad spend"], high: 4, low: 2 },
  { key: "cpc", label: "CPC", unit: "$", aliases: ["cpc", "cost per click"], high: 1.5, low: 0.3 },
  { key: "ctr", label: "CTR", unit: "%", aliases: ["ctr", "click-through rate", "click through rate"], high: 1, low: 0.3 },
  { key: "cvr", label: "CVR", unit: "%", aliases: ["cvr", "conversion rate"], high: 15, low: 5 },
  { key: "clicks", label: "Clicks", unit: "", aliases: ["clicks"], plural: true, high: 50, low: 10 },
  { key: "impressions", label: "Impressions", unit: "", aliases: ["impressions"], plural: true, high: 5000, low: 500 },
  { key: "spend", label: "Spend", unit: "$", aliases: ["ad spend", "spend"], high: 100, low: 10 },
  { key: "sales", label: "Sales", unit: "$", aliases: ["sales", "revenue"], plural: true, high: 500, low: 50 },
  { key: "orders", label: "Orders", unit: "", aliases: ["orders", "conversions"], plural: true, high: 10, low: 2 },
  { key: "dos", label: "Days of supply", unit: "days", aliases: ["days of supply", "days of stock", "inventory", "stock"], plural: true, high: 60, low: 14 },
  { key: "pace", label: "Budget pace", unit: "%", aliases: ["budget pace", "spend pace", "pacing"], high: 90, low: 40 },
  { key: "sov", label: "Share of voice", unit: "%", aliases: ["share of voice", "sov"], high: 40, low: 20 },
];
export const metricOf = (key: string): MetricDef => METRICS.find((m) => m.key === key) ?? { key, label: key, unit: "", aliases: [], high: 0, low: 0 };
/** Lower-case a phrase for mid-sentence use, keeping acronyms (ACOS, ROAS, SP) as they are. */
export const lc = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

export const OPERATORS: { key: Operator; label: string }[] = [
  { key: "gt", label: "is over" },
  { key: "gte", label: "is at least" },
  { key: "lt", label: "is under" },
  { key: "lte", label: "is at most" },
  { key: "eq", label: "is" },
  { key: "between", label: "is between" },
];

export const ACTIONS: { key: ActionType; label: string; takes?: "%" | "$" | "%$"; budget?: boolean }[] = [
  { key: "lower_bid", label: "Lower the bid", takes: "%$" },
  { key: "raise_bid", label: "Raise the bid", takes: "%$" },
  { key: "set_bid", label: "Set the bid to", takes: "$" },
  { key: "pause", label: "Pause it" },
  { key: "enable", label: "Enable it" },
  { key: "raise_budget", label: "Raise the budget", takes: "%$", budget: true },
  { key: "lower_budget", label: "Lower the budget", takes: "%$", budget: true },
  { key: "set_budget", label: "Set the budget to", takes: "$", budget: true },
  { key: "harvest", label: "Harvest as a keyword" },
  { key: "switch_strategy", label: "Switch bidding to Dynamic up & down" },
];

export const ENTITIES: Entity[] = ["keywords", "targets", "campaigns", "products", "search terms"];

/* ----------------------------------------------------------------- describing */
const num = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? String(Math.round(v)) : v.toFixed(2).replace(/0$/, "").replace(/\.0$/, ""));
export function formatValue(metric: string, v: number) {
  const u = metricOf(metric).unit;
  if (u === "%") return `${num(v)}%`;
  if (u === "$") return `$${v.toFixed(2).replace(/\.00$/, "")}`;
  if (u === "x") return `${num(v)}x`;
  if (u === "days") return `${num(v)} days`;
  return v.toLocaleString();
}
export function describeCondition(c: Condition) {
  const def = metricOf(c.metric);
  const is = def.plural ? "are" : "is";
  const m = def.label;
  if (c.operator === "between") return `${m} ${is} between ${formatValue(c.metric, c.value)} and ${formatValue(c.metric, c.maxValue ?? c.value)}`;
  if (c.operator === "eq" && c.value === 0) return `${m} ${is} zero`;
  const word = OPERATORS.find((o) => o.key === c.operator)!.label.replace(/^is /, "");
  return `${m} ${is} ${word === "is" ? "" : word + " "}${formatValue(c.metric, c.value)}`;
}
export function describeAction(a: Action) {
  const amt = a.value === undefined ? "" : a.unit === "$" ? `$${a.value.toFixed(2).replace(/\.00$/, "")}` : `${num(a.value)}%`;
  switch (a.type) {
    case "lower_bid": return `Lower the bid by ${amt}`;
    case "raise_bid": return `Raise the bid by ${amt}`;
    case "set_bid": return `Set the bid to ${amt}`;
    case "pause": return "Pause it";
    case "enable": return "Enable it";
    case "raise_budget": return `Raise the budget by ${amt}`;
    case "lower_budget": return `Lower the budget by ${amt}`;
    case "set_budget": return `Set the budget to ${amt}`;
    case "harvest": return "Harvest it as an exact keyword";
    case "switch_strategy": return "Switch bidding to Dynamic up & down";
  }
}
export function describeSchedule(d: RuleDraft) {
  const s = d.schedule;
  if (!s.frequency) return "";
  const f = s.frequency === "hourly" ? "Every hour" : s.frequency === "daily" ? "Every day" : "Every week";
  const at = s.time && s.frequency !== "hourly" ? ` at ${s.time}` : "";
  const days = s.days === "weekdays" ? " · weekdays only" : s.days === "weekends" ? " · weekends only" : "";
  return `${f}${at}${days}`;
}
export function describeScope(d: RuleDraft) {
  const parts: string[] = [];
  if (d.scope.adTypes.length) parts.push(d.scope.adTypes.join(" / "));
  if (d.scope.entity) parts.push(d.scope.entity);
  return parts.join(" ");
}
export const describeGuardrails = (d: RuleDraft) => {
  const g = d.guardrails;
  const out: string[] = [];
  if (g.minBid !== undefined) out.push(`Never below $${g.minBid.toFixed(2)}`);
  if (g.maxBid !== undefined) out.push(`Never above $${g.maxBid.toFixed(2)}`);
  if (g.maxBudget !== undefined) out.push(`Budget never above $${g.maxBudget}`);
  if (g.maxChangesPerWeek !== undefined) out.push(`At most ${g.maxChangesPerWeek} change${g.maxChangesPerWeek === 1 ? "" : "s"} a week`);
  if (g.cooldownDays !== undefined) out.push(`Wait ${g.cooldownDays} day${g.cooldownDays === 1 ? "" : "s"} between changes`);
  return out;
};
/** "IF ACOS is over 35% and Clicks is at least 20 → Lower the bid by 10%" */
export function oneLiner(d: RuleDraft) {
  const ifs = d.conditions.map((c) => lc(describeCondition(c))).join(d.logic === "all" ? " and " : " or ");
  const thens = d.actions.map(describeAction).join(", ");
  return `${ifs ? `If ${lc(ifs)}` : "If …"} → ${thens ? lc(thens) : "…"}`;
}
export const isFilled = (d: RuleDraft, b: BlockKey) =>
  b === "when" ? !!d.schedule.frequency
  : b === "scope" ? !!d.scope.entity || d.scope.adTypes.length > 0
  : b === "if" ? d.conditions.length > 0
  : b === "then" ? d.actions.length > 0
  : describeGuardrails(d).length > 0;
export const isReady = (d: RuleDraft) => d.conditions.length > 0 && d.actions.length > 0;

/* ----------------------------------------------------------------- creating */
let seq = 0;
export const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export const emptyDraft = (): RuleDraft => ({
  name: "Untitled automation",
  schedule: { days: "all" },
  scope: { adTypes: [] },
  logic: "all",
  conditions: [],
  actions: [],
  guardrails: {},
});

const C = (metric: string, operator: Operator, value: number, maxValue?: number): Condition => ({ id: uid("c"), metric, operator, value, maxValue });
const A = (type: ActionType, value?: number, unit?: "%" | "$"): Action => ({ id: uid("a"), type, value, unit });

/** A sensible starting point for each template. */
export function draftFromTemplate(templateId: string): RuleDraft {
  const t = ruleTemplates.find((x) => x.id === templateId);
  const base = { ...emptyDraft(), name: t?.name ?? "Untitled automation", templateId };
  const presets: Record<string, Partial<RuleDraft>> = {
    inventory: { schedule: { frequency: "daily", time: "06:00", days: "all" }, scope: { adTypes: ["SP"], entity: "campaigns" }, lookbackDays: 30, conditions: [C("dos", "lt", 14)], actions: [A("pause")], guardrails: { cooldownDays: 3 } },
    platform: { schedule: { frequency: "daily", time: "09:00", days: "all" }, scope: { adTypes: ["SP"], entity: "campaigns" }, lookbackDays: 14, conditions: [C("roas", "lt", 2)], actions: [A("lower_bid", 10, "%")], guardrails: { minBid: 0.2 } },
    placement: { schedule: { frequency: "daily", time: "09:00", days: "all" }, scope: { adTypes: ["SP"], entity: "campaigns" }, lookbackDays: 14, conditions: [C("acos", "gt", 40)], actions: [A("lower_bid", 15, "%")], guardrails: { minBid: 0.2 } },
    sov: { schedule: { frequency: "daily", time: "08:00", days: "all" }, scope: { adTypes: ["SB"], entity: "campaigns" }, lookbackDays: 7, conditions: [C("sov", "lt", 20)], actions: [A("raise_bid", 10, "%")], guardrails: { maxBid: 3 } },
    "state-change": { schedule: { frequency: "daily", time: "07:00", days: "all" }, scope: { adTypes: ["SP"], entity: "campaigns" }, lookbackDays: 30, conditions: [C("roas", "lt", 1.5), C("spend", "gt", 100)], actions: [A("pause")] },
    budget: { schedule: { frequency: "hourly", days: "all" }, scope: { adTypes: ["SP"], entity: "campaigns" }, lookbackDays: 1, conditions: [C("pace", "gt", 90)], actions: [A("raise_budget", 15, "%")], guardrails: { maxBudget: 500, maxChangesPerWeek: 2 } },
    "bidding-strategy": { schedule: { frequency: "weekly", time: "09:00", days: "all" }, scope: { adTypes: ["SP"], entity: "campaigns" }, lookbackDays: 30, conditions: [C("orders", "gte", 30)], actions: [A("switch_strategy")] },
    bidder: { schedule: { frequency: "daily", time: "09:00", days: "all" }, scope: { adTypes: ["SP"], entity: "keywords" }, lookbackDays: 7, conditions: [C("acos", "gt", 35), C("clicks", "gte", 20)], actions: [A("lower_bid", 10, "%")], guardrails: { minBid: 0.2 } },
    "keyword-harvesting": { schedule: { frequency: "weekly", time: "08:00", days: "all" }, scope: { adTypes: ["SP"], entity: "search terms" }, lookbackDays: 14, conditions: [C("orders", "gte", 2), C("acos", "lt", 30)], actions: [A("harvest")] },
    keyword: { schedule: { frequency: "daily", time: "09:00", days: "all" }, scope: { adTypes: ["SP"], entity: "keywords" }, lookbackDays: 14, conditions: [C("acos", "gt", 40), C("orders", "eq", 0)], actions: [A("pause")] },
    target: { schedule: { frequency: "daily", time: "09:00", days: "all" }, scope: { adTypes: ["SP"], entity: "targets" }, lookbackDays: 30, conditions: [C("clicks", "gte", 15), C("orders", "eq", 0)], actions: [A("pause")] },
  };
  return { ...base, ...(presets[templateId] ?? {}) } as RuleDraft;
}

/* ----------------------------------------------------------------- understanding */
export interface Understood {
  draft: RuleDraft;
  changed: BlockKey[];
  reply: string;
  followUps: string[];
}

const NUM = String.raw`\$?\s*(\d+(?:\.\d+)?)\s*(%|x|\$|k)?`;
const OP_WORDS: [RegExp, Operator][] = [
  [/^(?:is\s+)?(?:over|above|more than|greater than|higher than|exceeds?|>)\s*$/i, "gt"],
  [/^(?:is\s+)?(?:at least|>=|minimum of|min)\s*$/i, "gte"],
  [/^(?:is\s+)?(?:under|below|less than|lower than|fewer than|<)\s*$/i, "lt"],
  [/^(?:is\s+)?(?:at most|<=|no more than|max)\s*$/i, "lte"],
  [/^(?:is\s+|=\s*|of\s+)$/i, "eq"],
];
const opOf = (w: string): Operator | null => {
  const t = w.trim();
  for (const [re, op] of OP_WORDS) if (re.test(t + (t ? "" : ""))) return op;
  return null;
};
const toNumber = (v: string, suffix?: string) => parseFloat(v) * (suffix === "k" ? 1000 : 1);

/** Conditions Ann filled in from vague words, so it can say what it assumed. */
let assumed: string[] = [];

function findConditions(text: string): Condition[] {
  const out: Condition[] = [];
  const lower = text.toLowerCase();
  for (const m of METRICS) {
    for (const alias of m.aliases) {
      const a = alias.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
      // "<metric> is over 35%", "<metric> between 10 and 20", "<metric> > 2x"
      const after = new RegExp(`\\b${a}\\b\\s*(?:is\\s+|of\\s+)?(over|above|more than|greater than|higher than|exceeds?|at least|under|below|less than|lower than|fewer than|at most|no more than|between|>=|<=|>|<|=)?\\s*${NUM}(?:\\s*(?:and|to|-)\\s*${NUM})?`, "i");
      // "at least 20 clicks", "over 1000 impressions", "zero / no sales"
      const before = new RegExp(`(at least|more than|over|under|less than|fewer than|at most|no more than)\\s+${NUM}\\s*${a}\\b`, "i");
      const zero = new RegExp(`\\b(?:zero|no|0)\\s+${a}\\b`, "i");
      let cond: Condition | null = null;
      const z = lower.match(zero);
      const b = text.match(before);
      const f = text.match(after);
      if (z) cond = C(m.key, "eq", 0);
      else if (b) {
        const op = opOf(b[1]) ?? "gte";
        cond = C(m.key, op === "lt" && /fewer|less/.test(b[1]) ? "lt" : op, toNumber(b[2], b[3]));
      } else if (f && (f[1] || /(%|x)/.test(f[3] ?? "") || /\$/.test(f[0]))) {
        if ((f[1] ?? "").toLowerCase() === "between" && f[4]) cond = C(m.key, "between", toNumber(f[2], f[3]), toNumber(f[4], f[5]));
        else cond = C(m.key, opOf(f[1] ?? "") ?? (f[1] ? "eq" : "gt"), toNumber(f[2], f[3]));
      }
      // "10+ clicks"
      const plus = new RegExp(`(\\d+)\\+\\s*${a}\\b`, "i").exec(text);
      if (!cond && plus) cond = C(m.key, "gte", parseFloat(plus[1]));
      // vague: "high ACOS", "low conversions", "ACOS is high" → the metric's usual threshold (Ann says it assumed it)
      const vague = new RegExp(`\\b(high|higher|poor|bad|low|lower|weak|strong|good)\\s+${a}\\b|\\b${a}\\s+(?:is|are|that is|that are)?\\s*(high|low|too high|too low)\\b`, "i").exec(text);
      if (!cond && vague) {
        const w = (vague[1] ?? vague[2]).toLowerCase();
        const high = /high|strong|good/.test(w) && !(m.key === "acos" && /good/.test(w));
        const poor = /poor|bad|weak/.test(w);
        // "poor ROAS" is low ROAS; "poor ACOS" is high ACOS
        const above = poor ? m.key === "acos" || m.key === "cpc" : high;
        cond = C(m.key, above ? "gt" : "lt", above ? m.high : m.low);
        assumed.push(describeCondition(cond));
      }
      if (cond) {
        out.push(cond);
        break;
      }
    }
  }
  return out;
}

function findActions(text: string): Action[] {
  const t = text.toLowerCase();
  const out: Action[] = [];
  const amount = (s: string) => {
    const m = s.match(/(?:by|to)?\s*(\$)?\s*(\d+(?:\.\d+)?)\s*(%|cents?)?/);
    if (!m) return { value: undefined, unit: undefined };
    if (m[3]?.startsWith("cent")) return { value: parseFloat(m[2]) / 100, unit: "$" as const };
    return { value: parseFloat(m[2]), unit: (m[1] ? "$" : m[3] === "%" ? "%" : "%") as "%" | "$" };
  };
  const bid = t.match(/\b(lower|decrease|reduce|cut|drop|raise|increase|boost|bump|set)\s+(?:the\s+|their\s+|its\s+)?bids?\b([^,.;]*)/);
  const bidAlt = t.match(/\bbids?\s+(down|up)\s+(?:by\s+)?([^,.;]*)/);
  const budget = t.match(/\b(lower|decrease|reduce|cut|raise|increase|boost|set)\s+(?:the\s+|their\s+|its\s+)?(?:daily\s+)?budgets?\b([^,.;]*)/);
  if (bid) {
    const verb = bid[1];
    const { value, unit } = amount(bid[2]);
    out.push(A(verb === "set" ? "set_bid" : /raise|increase|boost|bump/.test(verb) ? "raise_bid" : "lower_bid", value ?? (verb === "set" ? 1 : 10), verb === "set" ? "$" : unit ?? "%"));
  } else if (bidAlt) {
    const { value, unit } = amount(bidAlt[2]);
    out.push(A(bidAlt[1] === "up" ? "raise_bid" : "lower_bid", value ?? 10, unit ?? "%"));
  }
  if (budget) {
    const verb = budget[1];
    const { value, unit } = amount(budget[2]);
    out.push(A(verb === "set" ? "set_budget" : /raise|increase|boost/.test(verb) ? "raise_budget" : "lower_budget", value ?? (verb === "set" ? 50 : 15), verb === "set" ? "$" : unit ?? "%"));
  }
  if (/\b(pause|stop|turn off|switch off)\b/.test(t)) out.push(A("pause"));
  if (/\b(enable|resume|turn on|re-?activate)\b/.test(t) && !/\bpause\b/.test(t)) out.push(A("enable"));
  if (/\bharvest/.test(t)) out.push(A("harvest"));
  if (/dynamic (up|bidding)|switch (the )?bidding|bidding strategy/.test(t)) out.push(A("switch_strategy"));
  return out;
}

/** Turn one message into changes to the draft, plus Ann's reply and follow-up chips. */
export function understand(message: string, current: RuleDraft): Understood {
  const text = message.trim();
  const t = text.toLowerCase();
  const d: RuleDraft = JSON.parse(JSON.stringify(current));
  const changed = new Set<BlockKey>();
  const said: string[] = [];

  // "make it 15%" / "change it to $0.15" → the first action's amount
  const tweak = t.match(/\b(?:make it|change it to|use|set it to)\s+(\$)?(\d+(?:\.\d+)?)\s*(%)?/);
  if (tweak && d.actions.some((a) => a.value !== undefined) && !findConditions(text).length) {
    const a = d.actions.find((x) => x.value !== undefined)!;
    a.value = parseFloat(tweak[2]);
    if (tweak[1]) a.unit = "$";
    else if (tweak[3]) a.unit = "%";
    changed.add("then");
    said.push(`${describeAction(a).toLowerCase()} instead`);
  }

  // WHEN
  const freq: Frequency | undefined = /\b(hourly|every hour|each hour)\b/.test(t) ? "hourly" : /\b(daily|every day|each day|every morning|every night|nightly)\b/.test(t) ? "daily" : /\b(weekly|every week|once a week|every (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/.test(t) ? "weekly" : undefined;
  const time = t.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  const days: Days | undefined = /weekdays?|monday to friday|mon-fri|business days/.test(t) && !/weekends?/.test(t) ? "weekdays" : /weekends?/.test(t) ? "weekends" : /every day of the week|all days|weekends too/.test(t) ? "all" : undefined;
  if (freq) { d.schedule.frequency = freq; changed.add("when"); }
  if (time) {
    let h = parseInt(time[1], 10);
    if (time[3] === "pm" && h < 12) h += 12;
    if (time[3] === "am" && h === 12) h = 0;
    if (h <= 23) {
      d.schedule.time = `${String(h).padStart(2, "0")}:${time[2] ?? "00"}`;
      if (!d.schedule.frequency) d.schedule.frequency = "daily";
      changed.add("when");
    }
  }
  if (days) { d.schedule.days = days; if (!d.schedule.frequency) d.schedule.frequency = "daily"; changed.add("when"); }

  // APPLIES TO
  const adTypes = new Set<AdType>(d.scope.adTypes);
  const sawType = /\b(sp|sb|sd|sponsored products|sponsored brands|sponsored display)\b/.test(t);
  if (sawType) {
    adTypes.clear();
    if (/\b(sp|sponsored products)\b/.test(t)) adTypes.add("SP");
    if (/\b(sb|sponsored brands)\b/.test(t)) adTypes.add("SB");
    if (/\b(sd|sponsored display)\b/.test(t)) adTypes.add("SD");
    d.scope.adTypes = Array.from(adTypes);
    changed.add("scope");
  }
  const entity: Entity | undefined = /search terms?/.test(t) ? "search terms" : /\bkeywords?\b/.test(t) ? "keywords" : /\b(targets?|product targets?|asins?)\b/.test(t) && !/target (acos|roas)/.test(t) ? "targets" : /\bproducts?\b/.test(t) && /inventory|stock|supply/.test(t) ? "products" : /\bcampaigns?\b/.test(t) && !/\bkeywords?\b/.test(t) ? "campaigns" : undefined;
  if (entity && entity !== d.scope.entity) { d.scope.entity = entity; changed.add("scope"); }
  const named = text.match(/campaigns?\s+(?:named|called|containing|with|matching)\s+["“']?([\w &|-]+?)["”']?(?=[,.;]|\s+(?:and|with|if|when|where|daily|weekly|hourly)\b|$)/i) ?? text.match(/\b(?:in|on|for)\s+(?:my\s+|the\s+)?["“']?([A-Z][\w-]+(?:\s[A-Z][\w-]+)?)["”']?\s+campaigns?\b/);
  if (named && !/^(sp|sb|sd|all|auto|manual|my|the)$/i.test(named[1].trim())) { d.scope.campaignMatch = named[1].trim(); changed.add("scope"); }
  if (/\bauto campaigns?\b/.test(t)) { d.scope.campaignMatch = "Auto"; changed.add("scope"); }

  // IF
  assumed = [];
  const conds = findConditions(text);
  const guessed = [...assumed];
  if (conds.length) {
    for (const c of conds) {
      const i = d.conditions.findIndex((x) => x.metric === c.metric);
      if (i >= 0) d.conditions[i] = { ...c, id: d.conditions[i].id };
      else d.conditions.push(c);
    }
    if (/\bor\b/.test(t) && conds.length > 1 && !/\band\b/.test(t)) d.logic = "any";
    changed.add("if");
  }
  const look = t.match(/(?:last|past|previous|over the last|in the last|lookback(?: of)?)\s+(\d+)\s*(days?|d\b|weeks?)/) ?? t.match(/\b(\d+)\s*-?\s*(days?|d)\s+lookback/);
  if (look) { d.lookbackDays = parseInt(look[1], 10) * (look[2].startsWith("week") ? 7 : 1); changed.add("if"); }
  if (/\bremove\b.*\b(clicks|orders|acos|roas|impressions|spend|sales)\b/.test(t)) {
    const m = t.match(/\bremove\b.*\b(clicks|orders|acos|roas|impressions|spend|sales)\b/)!;
    d.conditions = d.conditions.filter((c) => c.metric !== m[1]);
    changed.add("if");
  }

  // THEN
  const acts = findActions(text.replace(/never (below|above)[^,.;]*/gi, "").replace(/\b(min(?:imum)?|max(?:imum)?) bid[^,.;]*/gi, ""));
  if (acts.length) {
    d.actions = /\b(also|as well|additionally)\b/.test(t) ? [...d.actions, ...acts] : acts;
    changed.add("then");
  }

  // GUARDRAILS
  const minBid = t.match(/(?:never (?:go )?below|not below|no lower than|min(?:imum)? bid(?: of)?|bid floor(?: of)?|floor of)\s*\$?(\d+(?:\.\d+)?)/);
  const maxBid = t.match(/(?:never (?:go )?above|not above|no higher than|max(?:imum)? bid(?: of)?|cap(?: it)? at|bid cap(?: of)?)\s*\$?(\d+(?:\.\d+)?)/);
  const maxChanges = t.match(/(?:at most|max(?:imum)?|no more than|up to)\s*(\d+)\s*(?:changes?|times|adjustments?)\s*(?:a|per|each)\s*week/);
  const cool = t.match(/(?:cool-?down|wait)\s*(?:of\s*)?(\d+)\s*days?/);
  const budgetCap = t.match(/budget (?:never above|cap(?: of)?|max(?:imum)?(?: of)?)\s*\$?(\d+)/);
  if (minBid) { d.guardrails.minBid = parseFloat(minBid[1]); changed.add("guard"); }
  if (maxBid && !budgetCap) { d.guardrails.maxBid = parseFloat(maxBid[1]); changed.add("guard"); }
  if (budgetCap) { d.guardrails.maxBudget = parseFloat(budgetCap[1]); changed.add("guard"); }
  if (maxChanges) { d.guardrails.maxChangesPerWeek = parseInt(maxChanges[1], 10); changed.add("guard"); }
  if (cool) { d.guardrails.cooldownDays = parseInt(cool[1], 10); changed.add("guard"); }

  // NAME: a fresh rule takes its name from what it does
  if ((d.name === "Untitled automation" || !current.conditions.length) && d.actions.length && !current.templateId) d.name = autoName(d);

  let reply = replyFor(d, Array.from(changed), said);
  if (guessed.length) reply += ` (I picked the usual ${guessed.length > 1 ? "thresholds" : "threshold"} for that — tell me a number if you had one in mind.)`;
  return { draft: d, changed: Array.from(changed), reply, followUps: followUpsFor(d) };
}

function autoName(d: RuleDraft) {
  const a = d.actions[0];
  const verb = a.type.startsWith("lower") ? "Lower" : a.type.startsWith("raise") ? "Raise" : a.type === "pause" ? "Pause" : a.type === "enable" ? "Enable" : a.type === "harvest" ? "Harvest" : a.type.startsWith("set") ? "Set" : "Switch";
  const what = a.type.includes("budget") ? "budgets" : a.type.includes("bid") ? "bids" : d.scope.entity ?? "campaigns";
  const c = d.conditions[0];
  const def = c ? metricOf(c.metric) : null;
  const why = c && def ? ` when ${lc(def.label)} ${def.plural ? "are" : "is"} ${c.operator === "gt" || c.operator === "gte" ? "high" : c.operator === "eq" && c.value === 0 ? "zero" : "low"}` : "";
  return `${verb} ${what}${why}`;
}

function replyFor(d: RuleDraft, changed: BlockKey[], said: string[]): string {
  if (!changed.length) {
    return "I didn't catch a condition or an action there. Try something like “lower bids by 10% on keywords with ACOS over 35%”.";
  }
  const bits: string[] = [];
  if (said.length) bits.push(`Done — ${said.join(", ")}.`);
  else {
    const parts: string[] = [];
    if (changed.includes("then") && d.actions.length) parts.push(d.actions.map((a) => lc(describeAction(a))).join(" and "));
    if (changed.includes("if") && d.conditions.length) parts.push(`when ${d.conditions.map((c) => lc(describeCondition(c))).join(d.logic === "all" ? " and " : " or ")}${d.lookbackDays ? (d.lookbackDays === 1 ? " (last day)" : ` (last ${d.lookbackDays} days)`) : ""}`);
    if (changed.includes("scope") && isFilled(d, "scope")) {
      const where = d.scope.campaignMatch ? (d.scope.entity === "campaigns" ? ` matching “${d.scope.campaignMatch}”` : ` in campaigns matching “${d.scope.campaignMatch}”`) : "";
      parts.push(`for ${describeScope(d)}${where}`);
    }
    if (changed.includes("when") && d.schedule.frequency) parts.push(describeSchedule(d).toLowerCase());
    const guard = changed.includes("guard") ? describeGuardrails(d).map((g) => g.toLowerCase()) : [];
    bits.push(`Got it — ${parts.join(", ")}${parts.length ? "." : ""}`.replace(/— \./, "— updated."));
    if (guard.length) bits.push(`Guardrail: ${guard.join(", ")}.`);
  }
  const missing: string[] = [];
  if (!d.conditions.length) missing.push("when it should act (e.g. ACOS over 35%)");
  if (!d.actions.length) missing.push("what it should do when it matches");
  if (!d.schedule.frequency && d.conditions.length && d.actions.length) missing.push("how often it should run");
  if (missing.length) bits.push(`Tell me ${missing.join(" and ")}.`);
  else if (!said.length) bits.push("Click any block to fine-tune it, or preview the impact when you're ready.");
  return bits.join(" ");
}

function followUpsFor(d: RuleDraft): string[] {
  const out: string[] = [];
  if (!d.actions.length) out.push("Lower the bid by 10%", "Pause it");
  if (!d.conditions.length) out.push("When ACOS is over 35%", "When there are 15+ clicks and no orders");
  if (!d.schedule.frequency) out.push("Run daily at 9am");
  const bidAction = d.actions.find((a) => a.type.endsWith("_bid") && a.unit === "%");
  if (bidAction) out.push(`Make it ${bidAction.value === 15 ? 20 : 15}%`);
  if (d.actions.some((a) => a.type === "lower_bid") && d.guardrails.minBid === undefined) out.push("Never go below $0.20");
  if (d.actions.some((a) => a.type === "raise_bid") && d.guardrails.maxBid === undefined) out.push("Never go above $3");
  if (d.schedule.frequency && d.schedule.days === "all" && d.schedule.frequency !== "hourly") out.push("Only on weekdays");
  if (d.conditions.length && !d.conditions.some((c) => c.metric === "clicks")) out.push("Also require 10+ clicks");
  if (!d.lookbackDays && d.conditions.length) out.push("Look at the last 14 days");
  if (d.guardrails.maxChangesPerWeek === undefined && d.actions.length) out.push("At most 2 changes a week");
  return out.slice(0, 4);
}

/* ----------------------------------------------------------------- dry run */
export interface DryRunRow {
  name: string;
  id: string;
  current: string;
  next: string;
  changePct: number | null;
  why: string;
}
export interface DryRun {
  evaluated: number;
  wouldChange: number;
  wouldSkip: number;
  entityLabel: string;
  examples: DryRunRow[];
}

const POOL: Record<Entity, string[]> = {
  keywords: ["organic coffee beans", "dark roast ground", "cold brew coffee", "decaf whole bean", "espresso beans", "medium roast coffee", "french press coffee", "low acid coffee"],
  targets: ["B08P4X2Z1 · competitor", "category: Ground Coffee", "B09K7Q1LM · similar", "category: Coffee Pods", "B07Y3T8WQ · upsell"],
  campaigns: ["SP | Ground Coffee | 12 Oz | KT", "SP | Whole Bean | 2 lb | Auto", "SB | Brand | Video | Hero", "SP | Cold Brew | Concentrate", "SP | Decaf | Manual"],
  products: ["Ground Coffee 12 oz", "Whole Bean 2 lb", "Cold Brew Concentrate", "Decaf Medium Roast", "Espresso Pods 24ct"],
  "search terms": ["coffee beans organic", "best cold brew", "low acid ground coffee", "espresso dark roast", "whole bean decaf 2lb"],
};
const EVALUATED: Record<Entity, number> = { keywords: 312, targets: 140, campaigns: 48, products: 36, "search terms": 520 };

/** What the rule would do if it ran now (seeded by the rule itself, so the same rule always previews the same). */
export function dryRun(d: RuleDraft): DryRun {
  const entity = d.scope.entity ?? (d.actions.some((a) => a.type.includes("budget")) ? "campaigns" : "keywords");
  const r = rng(hash(JSON.stringify({ c: d.conditions.map(({ metric, operator, value }) => [metric, operator, value]), a: d.actions.map(({ type, value }) => [type, value]), e: entity })));
  const evaluated = EVALUATED[entity];
  const wouldChange = Math.max(1, Math.round(evaluated * (0.06 + r() * 0.2)));
  const action = d.actions[0];
  const examples: DryRunRow[] = [];
  for (let i = 0; i < 6; i++) {
    const name = pick(r, POOL[entity]);
    const id = String(100000000000 + Math.floor(r() * 899999999999));
    const c = d.conditions[0];
    let why = "Matched the automation";
    if (c) {
      const actual = c.operator === "eq" ? c.value : c.operator === "lt" || c.operator === "lte" ? c.value * (0.3 + r() * 0.6) : c.value * (1.1 + r() * 0.8);
      why = `${metricOf(c.metric).label} ${formatValue(c.metric, actual >= 10 ? Math.round(actual) : Math.round(actual * 100) / 100)}`;
    }
    let current = "";
    let next = "";
    let changePct: number | null = null;
    if (!action) {
      current = "—";
      next = "—";
    } else if (action.type.endsWith("_bid") || action.type.endsWith("_budget")) {
      const isBudget = action.type.endsWith("_budget");
      const base = isBudget ? 20 + Math.floor(r() * 180) : 0.4 + r() * 2.2;
      let after = base;
      const v = action.value ?? 0;
      if (action.type.startsWith("set")) after = v;
      else {
        const sign = action.type.startsWith("lower") ? -1 : 1;
        after = action.unit === "$" ? base + sign * v : base * (1 + (sign * v) / 100);
      }
      if (!isBudget) {
        if (d.guardrails.minBid !== undefined) after = Math.max(after, d.guardrails.minBid);
        if (d.guardrails.maxBid !== undefined) after = Math.min(after, d.guardrails.maxBid);
      } else if (d.guardrails.maxBudget !== undefined) after = Math.min(after, d.guardrails.maxBudget);
      after = Math.max(0, after);
      const fmt = (x: number) => (isBudget ? `$${Math.round(x)}` : `$${x.toFixed(2)}`);
      current = fmt(base);
      next = fmt(after);
      changePct = Math.round(((after - base) / base) * 100);
    } else {
      current = action.type === "enable" ? "Paused" : action.type === "harvest" ? "Search term" : action.type === "switch_strategy" ? "Fixed bids" : "Enabled";
      next = action.type === "pause" ? "Paused" : action.type === "enable" ? "Enabled" : action.type === "harvest" ? "Exact keyword" : "Dynamic up & down";
    }
    examples.push({ name, id, current, next, changePct, why });
  }
  return { evaluated, wouldChange, wouldSkip: evaluated - wouldChange, entityLabel: entity, examples };
}
