import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pencil, ShieldCheck } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AnxFilter, AnxRun, AnxSchedule, AnxTargeting } from "@/components/icons";
import { cn } from "@/lib/utils";
import {
  describeAction, describeCondition, describeGuardrails, describeSchedule, isFilled, lc,
  type BlockKey, type RuleDraft,
} from "@/data/ruleDraft";
import { NodeEditor } from "./NodeEditors";

const BLOCKS: { key: BlockKey; eyebrow: string; title: string; tone: string; icon: ReactNode; empty: string; optional?: boolean }[] = [
  { key: "when", eyebrow: "When", title: "Runs", tone: "pf-tone-sky", icon: <AnxSchedule className="h-3.5 w-3.5" />, empty: "Tell Aan how often it should run" },
  { key: "scope", eyebrow: "For", title: "Looks at", tone: "pf-tone-lilac", icon: <AnxTargeting className="h-3.5 w-3.5" />, empty: "Which keywords, targets or campaigns" },
  { key: "if", eyebrow: "If", title: "Conditions", tone: "pf-tone-peach", icon: <AnxFilter className="h-3.5 w-3.5" />, empty: "Waiting for a condition — e.g. ACOS over 35%" },
  { key: "then", eyebrow: "Then", title: "Actions", tone: "pf-tone-teal", icon: <AnxRun className="h-3.5 w-3.5" />, empty: "Waiting for an action — e.g. lower the bid 10%" },
  { key: "guard", eyebrow: "Limits", title: "Limits", tone: "pf-tone-plum", icon: <ShieldCheck className="h-3.5 w-3.5" />, empty: "Optional — e.g. never below $0.20", optional: true },
];

function Lines({ block, draft }: { block: BlockKey; draft: RuleDraft }) {
  if (block === "when") {
    const [f, days] = describeSchedule(draft).split(" · ");
    return (
      <>
        <p className="font-medium text-foreground">{f}</p>
        {days && <p className="text-muted-foreground">{days.replace(/^\w/, (c) => c.toUpperCase())}</p>}
      </>
    );
  }
  if (block === "scope") {
    const s = draft.scope;
    return (
      <>
        <div className="flex flex-wrap items-center gap-1">
          {(s.adTypes.length ? s.adTypes : ["All ad types"]).map((t) => (
            <span key={t} className="rounded bg-muted px-1.5 py-px text-2xs font-medium text-body">{t}</span>
          ))}
        </div>
        {s.entity && <p className="font-medium capitalize text-foreground">{s.entity}</p>}
        <p className="text-muted-foreground">{s.campaignMatch ? `In campaigns matching “${s.campaignMatch}”` : "In all campaigns"}</p>
      </>
    );
  }
  if (block === "if") {
    return (
      <>
        {draft.conditions.map((c, i) => (
          <div key={c.id}>
            {i > 0 && <p className="my-0.5 text-2xs font-semibold uppercase tracking-wide text-faint">{draft.logic === "all" ? "and" : "or"}</p>}
            <p className="font-medium text-foreground">{describeCondition(c)}</p>
          </div>
        ))}
        <p className="mt-1 text-muted-foreground">{(draft.lookbackDays ?? 14) === 1 ? "Looking at the last day" : `Looking at the last ${draft.lookbackDays ?? 14} days`}</p>
      </>
    );
  }
  if (block === "then") {
    return (
      <>
        {draft.actions.map((a) => (
          <p key={a.id} className="font-medium text-foreground">{describeAction(a)}</p>
        ))}
      </>
    );
  }
  return (
    <>
      {describeGuardrails(draft).map((g) => (
        <p key={g} className="font-medium text-foreground">{g}</p>
      ))}
    </>
  );
}

interface FlowProps {
  draft: RuleDraft;
  /** Bumped per block whenever Aan changes it, to replay the arrival highlight. */
  flash: Record<BlockKey, number>;
  onEdit: (next: RuleDraft, block: BlockKey) => void;
  /** Called when a block's editor closes after a hand edit. */
  onEditDone: (block: BlockKey) => void;
}

function FlowNode({ meta, draft, flash, onEdit, onEditDone, wide }: { meta: (typeof BLOCKS)[number]; draft: RuleDraft; flash: number; onEdit: FlowProps["onEdit"]; onEditDone: FlowProps["onEditDone"]; wide: boolean }) {
  const filled = isFilled(draft, meta.key);
  const [lit, setLit] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (!flash) return;
    }
    setLit(true);
    const t = window.setTimeout(() => setLit(false), 1400);
    return () => window.clearTimeout(t);
  }, [flash]);

  return (
    <Popover onOpenChange={(o) => !o && onEditDone(meta.key)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-flow-node={meta.key}
          className={cn(
            meta.tone,
            "group relative flex min-h-[132px] w-full flex-col rounded-xl border bg-card p-2.5 text-left text-xs transition-[box-shadow,border-color,transform] duration-200",
            "hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-18px_rgb(16_20_40/0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            filled ? "border-border shadow-[0_1px_2px_rgb(16_20_40/0.05)]" : "border-dashed border-border bg-card/60",
            lit && "ring-2 ring-[color:var(--pf-accent)] ring-offset-2 ring-offset-background",
            wide ? "" : "max-w-[440px]"
          )}
        >
          <div className="mb-2 flex min-w-0 items-center gap-1.5">
            <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md", filled ? "pf-soft pf-text" : "bg-muted text-faint")}>{meta.icon}</span>
            <span className={cn("truncate text-2xs font-semibold uppercase tracking-wide", filled ? "pf-text" : "text-faint")}>{meta.eyebrow}</span>
            <Pencil className="ml-auto h-3 w-3 shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          {filled ? (
            <div key={flash} className={cn("space-y-0.5 leading-snug", flash > 0 && "animate-in fade-in-0 zoom-in-95 duration-300")}>
              <Lines block={meta.key} draft={draft} />
            </div>
          ) : (
            <p className="leading-snug text-faint">{meta.empty}</p>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[440px] max-w-[92vw] p-3">
        <div className="mb-3 flex items-center gap-2">
          <span className={cn(meta.tone, "pf-soft pf-text flex h-6 w-6 items-center justify-center rounded-md")}>{meta.icon}</span>
          <p className="text-sm font-semibold text-foreground">{meta.eyebrow}</p>
          {meta.optional && <span className="text-2xs text-faint">optional</span>}
        </div>
        <NodeEditor block={meta.key} draft={draft} onChange={(next) => onEdit(next, meta.key)} />
      </PopoverContent>
    </Popover>
  );
}

/** A connector between two nodes: a line with an arrowhead, horizontal (row) or vertical (stack). */
function Connector({ vertical, on }: { vertical: boolean; on: boolean }) {
  return vertical ? (
    <svg width="12" height="26" viewBox="0 0 12 26" className={cn("mx-auto shrink-0", on ? "text-primary/50" : "text-border")} aria-hidden>
      <path d="M6 0v20" stroke="currentColor" strokeWidth="1.5" strokeDasharray={on ? undefined : "3 3"} />
      <path d="M2 18l4 5 4-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg width="26" height="12" viewBox="0 0 26 12" className={cn("shrink-0 self-center", on ? "text-primary/50" : "text-border")} aria-hidden>
      <path d="M0 6h20" stroke="currentColor" strokeWidth="1.5" strokeDasharray={on ? undefined : "3 3"} />
      <path d="M18 2l5 4-5 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The rule, read left to right: WHEN → APPLIES TO → IF → THEN → GUARDRAILS. Stacks top to bottom when narrow. */
export function RuleFlow({ draft, flash, onEdit, onEditDone }: FlowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= 760));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full">
      <div className={cn("flex", wide ? "flex-row items-stretch" : "flex-col items-center")}>
        {BLOCKS.map((b, i) => (
          <div key={b.key} className={cn("flex", wide ? cn("min-w-0 flex-row", b.key === "if" || b.key === "then" ? "flex-[1.35]" : "flex-1") : "w-full flex-col items-center")}>
            {i > 0 && <Connector vertical={!wide} on={isFilled(draft, BLOCKS[i - 1].key) && isFilled(draft, b.key)} />}
            <div className={cn("min-w-0", wide ? "flex-1" : "w-full flex justify-center")}>
              <FlowNode meta={b} draft={draft} flash={flash[b.key]} onEdit={onEdit} onEditDone={onEditDone} wide={wide} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export { BLOCKS as FLOW_BLOCKS };
export const blockSummary = (d: RuleDraft, b: BlockKey) =>
  b === "when" ? describeSchedule(d) || "no schedule"
  : b === "scope" ? [d.scope.adTypes.join("/") || "all ad types", d.scope.entity ?? "", d.scope.campaignMatch ? `matching “${d.scope.campaignMatch}”` : ""].filter(Boolean).join(" ")
  : b === "if" ? d.conditions.map((c) => lc(describeCondition(c))).join(d.logic === "all" ? " and " : " or ") || "no conditions"
  : b === "then" ? d.actions.map((a) => lc(describeAction(a))).join(", ") || "no actions"
  : describeGuardrails(d).map(lc).join(", ") || "no limits";
