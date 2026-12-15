import { BarChart3, FileText, MessageSquareText, Package, ShieldCheck, Users } from "lucide-react";
import { catalogProducts } from "@/data/mockCatalog";
import { OPPORTUNITY_LABEL } from "@/data/mockCreativeLab";
import type { Opportunity, SourceTag } from "@/types/creativeLab";
import type { StatusTone } from "@/components/kit/StatusDot";
import type { LabStage } from "./useLabState";
import { cn } from "@/lib/utils";

export const productOf = (id: string) => catalogProducts.find((p) => p.id === id);

const SOURCE_ICON: Record<SourceTag["kind"], typeof FileText> = {
  reviews: MessageSquareText,
  listing: FileText,
  catalog: Package,
  ads: BarChart3,
  seller: ShieldCheck,
  competitor: Users,
};

/** Where a fact came from. Every claim in the plan carries at least one. */
export function SourceChip({ source, className }: { source: SourceTag; className?: string }) {
  const Icon = SOURCE_ICON[source.kind];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-2xs text-muted-foreground", className)}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      {source.label}
    </span>
  );
}

const KIND_TONE: Record<Opportunity["kind"], string> = {
  "main-ctr": "bg-primary/10 text-primary-text",
  objection: "bg-warning-tint text-foreground",
  coverage: "bg-muted text-foreground",
  "spend-cvr": "bg-destructive-tint text-destructive-text",
};

export function OpportunityChip({ kind }: { kind: Opportunity["kind"] }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-md px-1.5 py-0.5 text-2xs font-medium", KIND_TONE[kind])}>{OPPORTUNITY_LABEL[kind]}</span>;
}

/** Listing completeness, 0–100. A diagnostic, never a predicted lift. */
export function ListingScore({ value }: { value: number }) {
  const tone = value >= 80 ? "bg-success" : value >= 70 ? "bg-warning" : "bg-destructive";
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <span className="relative h-1.5 w-12 overflow-hidden rounded-full bg-muted">
        <span className={cn("absolute inset-y-0 left-0 rounded-full", tone)} style={{ width: `${value}%` }} />
      </span>
      <span className="text-xs text-foreground">{value}</span>
    </span>
  );
}

/** Generated-image stand-in: the product's own photo, framed the way each slot would be shot. MAIN is always a
 *  white packshot; tiles get a soft scene tint. No image API: the prototype has no backend. */
export function SlotImage({ src, slot, index = 0, state, className }: { src: string; slot: string; index?: number; state?: "original" | "generated"; className?: string }) {
  const tints = ["from-sky-100 to-indigo-100", "from-amber-50 to-rose-100", "from-emerald-50 to-teal-100", "from-violet-100 to-fuchsia-50", "from-stone-100 to-orange-50"];
  const isMain = slot === "MAIN";
  return (
    <div
      className={cn(
        "relative flex aspect-square items-center justify-center overflow-hidden rounded-md",
        isMain ? "bg-white" : cn("bg-gradient-to-br dark:opacity-90", tints[index % tints.length]),
        state === "original" && "grayscale-[35%]",
        className,
      )}
    >
      <img
        src={src}
        alt=""
        className={cn("object-contain mix-blend-multiply", isMain ? "h-[82%] w-[82%]" : "h-[62%] w-[62%] rotate-[-4deg] drop-shadow-md")}
      />
    </div>
  );
}

const PRIORITY: Record<Opportunity["priority"], { label: string; tone: string }> = {
  high: { label: "HIGH", tone: "bg-destructive-tint text-destructive-text" },
  medium: { label: "MED", tone: "bg-primary/10 text-primary-text" },
  low: { label: "LOW", tone: "bg-success-tint text-foreground" },
};

export function PriorityChip({ priority }: { priority: Opportunity["priority"] }) {
  const p = PRIORITY[priority];
  return <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide", p.tone)}>{p.label}</span>;
}

/** Every stage a product moves through, in order: the Stage filter's values and the studio's lanes. */
export const STAGES: { id: LabStage; label: string; tone: StatusTone }[] = [
  { id: "to-plan", label: "To plan", tone: "caution" },
  { id: "rendering", label: "Rendering", tone: "info" },
  { id: "review", label: "Review", tone: "neutral" },
  { id: "live-wait", label: "Waiting to go live", tone: "caution" },
  { id: "measuring", label: "Measuring", tone: "info" },
  { id: "done", label: "Done", tone: "positive" },
];
export const stageMeta = (id: LabStage) => STAGES.find((s) => s.id === id) ?? STAGES[0];
