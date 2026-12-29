import { ExternalLink } from "lucide-react";
import { ScatterDataPoint } from "@/types/profitability";
import { Tier, tierColor } from "./scatterCluster";
import { cn } from "@/lib/utils";

import { AanWord } from "@/components/aan/AanWord";
import { AanOutlineIcon } from "@/components/aan/AanOutlineIcon";
const TIER_TONE: Record<Tier, string> = { loss: "pf-tone-plum", mid: "pf-tone-peach", winner: "pf-tone-teal" };

interface Props {
  points: ScatterDataPoint[];
  tier: Tier;
  x: number;
  y: number;
  onAskAan: (p: ScatterDataPoint) => void;
  onViewDetails?: (p: ScatterDataPoint) => void;
  onHoverIn?: () => void;
  onHoverOut?: () => void;
}

export function ScatterTooltipCard({ points, tier, x, y, onAskAan, onViewDetails, onHoverIn, onHoverOut }: Props) {
  const isCluster = points.length > 1;
  const head = points[0];
  return (
    <div
      className={cn(TIER_TONE[tier], "pf-bar pointer-events-auto absolute z-30 w-[300px] rounded-lg border border-border bg-popover p-3 shadow-xl animate-in fade-in-0 zoom-in-95 duration-press ease-ui")}
      style={{ left: x + 14, top: y - 8, transform: y > 220 ? "translateY(-100%)" : undefined }}
      onMouseEnter={onHoverIn}
      onMouseLeave={onHoverOut}
    >
      {isCluster ? (
        <>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">{points.length} products</span>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: tierColor[tier] }} />
          </div>
          <ul className="mb-2 space-y-1 max-h-[140px] overflow-y-auto">
            {points.slice(0, 6).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-foreground flex-1">{p.name}</span>
                <span className="shrink-0 text-muted-foreground">{p.profitMargin.toFixed(0)}%</span>
                {onViewDetails && (
                  <button
                    type="button"
                    onClick={() => onViewDetails(p)}
                    className="shrink-0 text-primary-text hover:underline text-2xs"
                  >
                    Details
                  </button>
                )}
              </li>
            ))}
            {points.length > 6 && (
              <li className="text-2xs text-muted-foreground">+ {points.length - 6} more</li>
            )}
          </ul>
          <p className="text-2xs text-muted-foreground">Click bubble to zoom into this cluster.</p>
        </>
      ) : (
        <>
          <div className="mb-2 flex items-start gap-2">
            <div className="h-10 w-10 shrink-0 rounded-md bg-muted" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{head.name}</p>
              <p className="text-2xs text-muted-foreground">
                ID: {head.id} · SKU: {head.id.toUpperCase()}
              </p>
            </div>
          </div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-2xs font-medium text-primary-text">
              Profit Margin: {head.profitMargin.toFixed(1)}%
            </span>
            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-2xs font-medium text-primary-text">
              Ad Spend: ${head.adSpend.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {onViewDetails && (
              <button
                type="button"
                onClick={() => onViewDetails(head)}
                className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-2xs font-medium text-primary-foreground hover:opacity-90"
              >
                <ExternalLink className="h-3 w-3" />
                View details
              </button>
            )}
            <button
              type="button"
              onClick={() => onAskAan(head)}
              className="inline-flex items-center gap-1 rounded-md border border-primary bg-transparent px-2 py-1 text-2xs font-medium text-primary-text hover:bg-primary/[0.06]"
            >
              <AanOutlineIcon className="h-3.5 w-3.5" />
              Ask <AanWord />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
