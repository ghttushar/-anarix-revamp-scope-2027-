import { ChartLineUpIcon, ScalesIcon } from '@phosphor-icons/react';
import type { WidgetDefinition } from '../../dashboard.types';
import { ENTITY, RULE, RULE_COMPARE_METRICS, RULE_TYPES } from './data';
import { RuleCompare, RuleImpact, readImpact, readRuleCompare } from './rule-nuggets';

// Nuggets built from Rules: what a rule changes against a baseline, and how two rules of a kind compare.
// Each picks its own sides, metrics and view inside the nugget; the date range sits with them on the control strip.

const RULES_LINK = { label: 'Open applied automations', to: '/advertising/rules/applied' };

export const RULES_WIDGETS: WidgetDefinition[] = [
  {
    kind: 'rule-impact',
    title: 'Automation impact',
    category: 'Automations',
    summary: 'Any campaign, keyword, target or ASIN with its automation, against a baseline without it.',
    dataPoints: ['Campaigns', 'Keywords', 'Targets', 'ASINs', '10 ad metrics'],
    size: { w: 8, h: 10, minW: 4, minH: 7 },
    defaults: { range: '7', a: 'c-summer', b: 'c-summer', metrics: ['roas'], viz: 'line' },
    fields: [],
    describe: (config) => {
      const c = readImpact(config);
      const rule = RULE[ENTITY[c.a].ruleId]?.name;
      return c.a === c.b ? `${ENTITY[c.a].name} · ${rule}` : `${ENTITY[c.a].name} vs ${ENTITY[c.b].name}`;
    },
    link: RULES_LINK,
    icon: ChartLineUpIcon,
    Body: RuleImpact,
  },
  {
    kind: 'rule-compare',
    title: 'Automation vs automation',
    category: 'Automations',
    summary: 'Two automations or templates of the same type, side by side on shared metrics.',
    dataPoints: ['Automations', 'Templates', 'Ad spend', 'ROAS', 'ACOS', 'CVR', 'CTR'],
    size: { w: 8, h: 10, minW: 4, minH: 7 },
    defaults: { range: '30', ruleType: 'bidding', a: 'bid-conservative', b: 'bid-aggressive', metrics: RULE_COMPARE_METRICS, viz: 'table' },
    fields: [],
    describe: (config) => {
      const c = readRuleCompare(config);
      return `${RULE_TYPES.find((t) => t.id === c.ruleType)?.label} · ${RULE[c.a].name} vs ${RULE[c.b].name}`;
    },
    link: RULES_LINK,
    icon: ScalesIcon,
    Body: RuleCompare,
  },
];
