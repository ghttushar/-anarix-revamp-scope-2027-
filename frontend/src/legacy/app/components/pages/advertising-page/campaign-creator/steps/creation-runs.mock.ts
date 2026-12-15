import {
  EMPTY_DRAFT, flattenProducts, objectiveDefaults, productsFor, recommendTargetingStrategies, strategiesForMode,
  type BiddingStrategy, type CcDraft, type CcStepId, type Marketplace,
} from '../campaign-creator.types';
import { placeUngrouped } from '../product-groups';

// Campaign creation jobs that are still running or did not finish, for the Creation activity page.
// Failures fall into the designer notes' three categories:
//   api      — the marketplace API had a transient problem. Retry resubmits straight away (maybe after a wait).
//   config   — a shared job setting was rejected, so nothing was created. Retry opens the settings to fix.
//   access   — the advertising account could not be authorized. The fix is to reconnect the account.
//   campaign — some campaigns were created and some were not. Retry opens the list of the failed ones.
//   skip     — an item was skipped (a duplicate target). Nothing to retry.

/** Created so far, out of planned: [done, planned]. */
export interface CreatedCounts {
  campaigns: [number, number];
  adGroups: [number, number];
  productAds: [number, number];
  targets: [number, number];
}

export const COUNT_ROWS: { key: keyof CreatedCounts; label: string; stage: string }[] = [
  { key: 'campaigns', label: 'campaigns', stage: 'Creating campaigns…' },
  { key: 'adGroups', label: 'ad groups', stage: 'Creating ad groups…' },
  { key: 'productAds', label: 'product ads', stage: 'Adding product ads…' },
  { key: 'targets', label: 'targets', stage: 'Adding targets…' },
];

export type RunCategory = 'api' | 'config' | 'access' | 'campaign' | 'skip';

/** The muted line under an error, saying where it came from. */
export const CATEGORY_LABEL: Record<RunCategory, string> = {
  api: 'Marketplace error',
  config: 'Job settings',
  access: 'Account access',
  campaign: 'Some campaigns',
  skip: 'Skipped item',
};

/** The setting the marketplace rejected, and what it needs to be. */
export interface RunIssue {
  field: 'dailyBudget' | 'startDate' | 'biddingStrategy';
  message: string;
  /** dailyBudget: the lowest budget the marketplace accepts. */
  min?: number;
  /** startDate / biddingStrategy: the value that was rejected. */
  rejected?: string;
  /** Legacy: the wizard step the setting lives on. */
  step?: CcStepId;
}

/** True while the draft still has the rejected setting. */
export function issueHolds(issue: RunIssue | null | undefined, d: Pick<CcDraft, 'dailyBudget' | 'startDate' | 'biddingStrategy'>): boolean {
  if (!issue) return false;
  if (issue.field === 'dailyBudget') return d.dailyBudget < (issue.min ?? 0);
  if (issue.field === 'startDate') return d.startDate === issue.rejected;
  return d.biddingStrategy === issue.rejected;
}

/** One campaign of a partly failed job that was not created. */
export interface FailedCampaign {
  id: string;
  name: string;
  error: string;
  reason: string;
  /** A rejected objectives setting, fixed on the campaign's page. */
  issue?: RunIssue;
  /** A target that already exists elsewhere in the account; removing it from the campaign fixes the failure. */
  duplicate?: string;
  /** The campaign's keyword targets. */
  keywords: string[];
  created: CreatedCounts;
  draft: () => CcDraft;
}

export interface CreationRun {
  id: string;
  entity: string;
  /** What kind of thing the row is: a whole job, one campaign or one target. */
  entityType: 'Job' | 'Campaign' | 'Target';
  marketplace: Marketplace;
  error: string;
  reason: string;
  nextStep: string;
  category: RunCategory;
  status: 'processing' | 'failed' | 'done';
  created: CreatedCounts;
  /** Milliseconds between progress ticks while processing. */
  pace?: number;
  /** A mock run that stays in process, so the in-process state can always be looked at. */
  steady?: boolean;
  /** The marketplace asked us to wait: Retry is available again at this time (epoch ms). */
  retryAfter?: number;
  /** config: the rejected job setting. */
  issue?: RunIssue;
  /** config: the saved job settings the fix starts from. */
  draft?: () => CcDraft;
  /** campaign: the campaigns that were not created. */
  failedCampaigns?: FailedCampaign[];
  /** How many times the job has been retried. */
  retries?: number;
}

/** A saved setup: 8 products, Manual targeting, one campaign per targeting type. */
export function savedRunDraft(marketplace: Marketplace = 'amazon', patch: Partial<CcDraft> = {}): CcDraft {
  const products = flattenProducts(productsFor(marketplace)).slice(0, 8);
  const recommended = strategiesForMode(recommendTargetingStrategies(products, marketplace), 'manual');
  const base: CcDraft = {
    ...EMPTY_DRAFT,
    ...objectiveDefaults(marketplace),
    marketplace,
    adType: 'sponsored-products',
    campaignMode: 'manual',
    productIds: products.map((p) => p.id),
    targetingStrategies: recommended.length ? recommended : ['exact', 'phrase'],
    structureId: 'targeting-type',
    dailyBudget: 25,
    ...patch,
  };
  return { ...base, productGroups: placeUngrouped(base) ?? [] };
}

const counts = (c: [number, number], g: [number, number], a: [number, number], t: [number, number]): CreatedCounts =>
  ({ campaigns: c, adGroups: g, productAds: a, targets: t });

const REJECTED_BIDDING: BiddingStrategy = 'Dynamic bids - up and down';

export const SEED_RUNS: CreationRun[] = [
  {
    id: 'run-auto-discovery',
    entity: 'Anarix_ALL_SP_Auto_Discovery',
    entityType: 'Campaign',
    marketplace: 'amazon',
    error: '', reason: '', nextStep: '',
    category: 'api',
    status: 'processing',
    steady: true,
    created: counts([3, 3], [2, 3], [0, 3], [0, 36]),
  },
  {
    id: 'run-electrolytes-launch',
    entity: 'Anarix_ELECTROLYTES_SP_Manual_Launch',
    entityType: 'Campaign',
    marketplace: 'amazon',
    error: '', reason: '', nextStep: '',
    category: 'api',
    status: 'processing',
    steady: true,
    created: counts([4, 4], [4, 4], [4, 4], [31, 52]),
  },
  {
    id: 'run-whey-exact',
    entity: 'Anarix_WHEY_SP_Manual_Exact',
    entityType: 'Campaign',
    marketplace: 'amazon',
    error: 'Marketplace timed out',
    reason: 'The Amazon Ads API stopped responding while ad groups were being created.',
    nextStep: 'Retry. Your settings are saved and nothing already created is repeated.',
    category: 'api',
    status: 'failed',
    created: counts([1, 2], [1, 2], [1, 2], [0, 28]),
  },
  {
    id: 'run-walmart-rate',
    entity: 'Anarix_HYDRATION_SP_Manual_Exact',
    entityType: 'Campaign',
    marketplace: 'walmart',
    error: 'Too many requests',
    reason: 'Walmart limits how often campaigns can be created and asked us to wait before trying again.',
    nextStep: 'Retry once the wait is over.',
    category: 'api',
    status: 'failed',
    retryAfter: Date.now() + 9 * 60_000 + 42_000,
    created: counts([2, 3], [2, 3], [2, 3], [18, 30]),
  },
  {
    id: 'run-manual-ai',
    entity: 'Anarix_ALL_SP_Manual_AI',
    entityType: 'Job',
    marketplace: 'amazon',
    error: 'Bidding strategy rejected',
    reason: 'Amazon does not allow "Dynamic bids - up and down" for campaigns that use a target ACOS.',
    nextStep: 'Pick another bidding strategy, then retry.',
    category: 'config',
    status: 'failed',
    created: counts([0, 2], [0, 2], [0, 2], [0, 24]),
    issue: {
      field: 'biddingStrategy',
      rejected: REJECTED_BIDDING,
      message: 'Amazon rejected "Dynamic bids - up and down" for this job. Pick another strategy.',
    },
    draft: () => savedRunDraft('amazon', { biddingStrategy: REJECTED_BIDDING, targetAcos: 25 }),
  },
  {
    id: 'run-walmart-access',
    entity: 'Anarix_SNACKS_SP_Launch',
    entityType: 'Job',
    marketplace: 'walmart',
    error: 'Account not authorized',
    reason: 'Walmart did not accept the connection to your advertising account.',
    nextStep: 'Reconnect the account, then retry.',
    category: 'access',
    status: 'failed',
    created: counts([0, 3], [0, 3], [0, 3], [0, 30]),
  },
  {
    id: 'run-protein-launch',
    entity: 'Anarix_PROTEIN_SP_Launch',
    entityType: 'Job',
    marketplace: 'amazon',
    error: '2 campaigns failed',
    reason: '3 of 5 campaigns were created. One budget was rejected and one target already exists.',
    nextStep: 'Fix the 2 campaigns, then retry them.',
    category: 'campaign',
    status: 'failed',
    created: counts([3, 5], [3, 5], [3, 5], [36, 60]),
    failedCampaigns: [
      {
        id: 'fc-protein-exact',
        name: 'Anarix_PROTEIN_SP_Manual_Exact',
        error: 'Budget rejected',
        reason: 'Amazon rejected a daily budget of $25 for this campaign.',
        issue: { field: 'dailyBudget', min: 40, message: 'Amazon rejected $25 for this campaign. Raise the daily budget to at least $40.' },
        keywords: ['whey protein', 'protein powder', 'whey isolate', 'protein shake', 'lean protein', 'grass fed whey'],
        created: counts([0, 1], [0, 1], [0, 1], [0, 12]),
        draft: () => savedRunDraft('amazon', { dailyBudget: 25 }),
      },
      {
        id: 'fc-protein-phrase',
        name: 'Anarix_PROTEIN_SP_Manual_Phrase',
        error: 'Duplicate target',
        reason: '"whey protein isolate" already exists in Anarix_WHEY_SP_Manual_Exact, so Amazon refused the campaign.',
        duplicate: 'whey protein isolate',
        keywords: ['whey protein isolate', 'protein for women', 'chocolate protein', 'vanilla protein', 'post workout protein', 'protein drink'],
        created: counts([0, 1], [0, 1], [0, 1], [0, 12]),
        draft: () => savedRunDraft('amazon', { dailyBudget: 50 }),
      },
    ],
  },
  {
    id: 'run-duplicate-target',
    entity: 'whey protein isolate',
    entityType: 'Target',
    marketplace: 'amazon',
    error: 'Duplicate target',
    reason: 'This keyword already exists in the ad group, so it was skipped.',
    nextStep: 'No action needed.',
    category: 'skip',
    status: 'failed',
    created: counts([1, 1], [1, 1], [1, 1], [11, 12]),
  },
];

/** One progress tick: fills the first unfinished count by about a sixth of its total. Returns null when all are full. */
export function advanceCounts(c: CreatedCounts): CreatedCounts | null {
  const row = COUNT_ROWS.find((r) => c[r.key][0] < c[r.key][1]);
  if (!row) return null;
  const [done, of] = c[row.key];
  return { ...c, [row.key]: [Math.min(of, done + Math.max(1, Math.ceil(of / 6))), of] };
}

export const stageOf = (c: CreatedCounts) => COUNT_ROWS.find((r) => c[r.key][0] < c[r.key][1])?.stage ?? 'Finishing up…';

/** Takes campaigns that were dropped from a retry out of the planned counts, so the job can finish without them. */
export function withoutCampaigns(c: CreatedCounts, dropped: FailedCampaign[]): CreatedCounts {
  const next = { ...c };
  for (const r of COUNT_ROWS) {
    const less = dropped.reduce((sum, f) => sum + (f.created[r.key][1] - f.created[r.key][0]), 0);
    next[r.key] = [c[r.key][0], Math.max(c[r.key][0], c[r.key][1] - less)];
  }
  return next;
}

/** "09:42" */
export const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
