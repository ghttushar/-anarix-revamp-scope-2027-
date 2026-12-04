import { useRef } from 'react';
import { useAanResponder } from '@/components/aan/AanContext';
import { generateCampaigns, totalAdGroups, type CcCampaign, type CcDraft, type CcProduct, type StructureId } from './campaign-creator.types';

/** Starting points Aan offers for a custom structure. */
export const STRUCTURE_SUGGESTIONS = [
  'Separate campaigns for Exact and Phrase keywords; keep Broad and Product Targeting together.',
  'One Auto campaign per product, and a single Manual campaign for everything else.',
  'Split by product, but group all keyword match types in one campaign each.',
];

export const STRUCTURE_WELCOME = [
  "Describe how you want your campaigns organised and I'll propose a structure; it's drawn on the page as I go. For example:",
  '',
  ...STRUCTURE_SUGGESTIONS.map((s) => `• ${s}`),
].join('\n');

/** Mock generation: each re-run alternates the underlying structure so the proposal visibly changes. */
function generate(draft: CcDraft, selectedProducts: CcProduct[], prompt: string, variant: number, previousCount?: number): CcCampaign[] {
  const wantsProducts = /product|separate/i.test(prompt);
  const order: StructureId[] = wantsProducts ? ['product-targeting', 'product-multi-auto'] : ['targeting-type', 'product-targeting'];
  let campaigns = generateCampaigns(order[variant % 2], selectedProducts, draft.targetingStrategies, draft.dailyBudget, draft.autoTypes);
  if (previousCount !== undefined && campaigns.length === previousCount) {
    campaigns = generateCampaigns(wantsProducts ? 'targeting-type' : 'consolidated', selectedProducts, draft.targetingStrategies, draft.dailyBudget, draft.autoTypes);
  }
  return campaigns;
}

function describe(proposal: CcCampaign[], selectedProducts: CcProduct[]): string {
  // Product-level separation is "Enabled" when every proposed campaign belongs to a single product.
  const productScoped = proposal.length > 0 && proposal.every((c) => c.productIds.length === 1) && selectedProducts.length > 1;
  const shown = proposal.slice(0, 8).map((c) => `• ${c.name} — ${c.adGroups.length} ad group${c.adGroups.length === 1 ? '' : 's'}`);
  const more = proposal.length > 8 ? [`• …and ${proposal.length - 8} more`] : [];
  return [
    `Here's what I'd suggest — **${proposal.length} campaigns** and **${totalAdGroups(proposal)} ad groups**. Product-level campaign separation: **${productScoped ? 'Enabled' : 'Disabled'}**.`,
    '',
    ...shown,
    ...more,
    '',
    "It's drawn on the page. Say **accept** to use it, **again** for another take, **start over**, or tell me what to change.",
  ].join('\n');
}

/**
 * While the Structure step is showing, the Aan side panel builds the custom campaign structure: a description becomes a
 * proposal on the page (draft.customCampaigns), "accept" applies it, "again" re-runs it, "start over" clears it.
 */
export function useAanStructureResponder(active: boolean, draft: CcDraft, selectedProducts: CcProduct[], onChange: (patch: Partial<CcDraft>) => void) {
  const variantRef = useRef(0);
  useAanResponder(active ? (text) => {
    const t = text.trim();
    const proposal = draft.customCampaigns as CcCampaign[] | null;
    const applied = draft.structureId === 'custom' && Boolean(proposal);

    if (/^(accept|apply|use (it|this)|yes|looks good)\b/i.test(t)) {
      if (!proposal) return "There's no proposal yet — describe how you want your campaigns organised and I'll draft one.";
      if (applied) return 'That structure is already applied.';
      onChange({ structureId: 'custom' });
      return `Applied — your campaigns will be built with this ${proposal.length}-campaign structure.`;
    }
    if (/^(start over|reset|clear)\b/i.test(t)) {
      onChange({ customCampaigns: null, customPrompt: '', structureId: applied ? null : draft.structureId });
      return 'Cleared. Describe the structure you want and I will start fresh.';
    }
    if (/^(again|another|try again|ask again|different)\b/i.test(t) && draft.customPrompt) {
      variantRef.current += 1;
      const next = generate(draft, selectedProducts, draft.customPrompt, variantRef.current, proposal?.length);
      onChange({ customPrompt: draft.customPrompt, customCampaigns: next, structureId: applied ? null : draft.structureId });
      return describe(next, selectedProducts);
    }
    variantRef.current = 0;
    const next = generate(draft, selectedProducts, t, 0);
    onChange({ customPrompt: t, customCampaigns: next, structureId: applied ? null : draft.structureId });
    return describe(next, selectedProducts);
  } : null);
}
