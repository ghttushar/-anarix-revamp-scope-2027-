import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Link2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { KIND_LABEL, type AccountKind, type ConnLink } from "@/contexts/AccountContext";
import { countryName } from "@/lib/onboarding/regions";
import { cn } from "@/lib/utils";
import { PRESS_SCALE } from "@/lib/motion";

/** A country as a small mono code chip (flag emoji don't render on Windows, so the code is the mark). */
export function CountryCode({ code, className }: { code: string; className?: string }) {
  return (
    <span title={countryName(code)} className={cn("inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-muted px-1 font-mono text-2xs font-medium text-foreground", className)}>
      {code}
    </span>
  );
}

/** "Seller · 3P" / "Vendor · 1P" as a quiet badge. */
export function KindBadge({ kind, className }: { kind: AccountKind; className?: string }) {
  const k = KIND_LABEL[kind];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-border px-2 py-px text-2xs text-muted-foreground", className)}>
      <span className="font-medium text-foreground">{k.name}</span>
      <span aria-hidden>·</span>
      {k.tag}
    </span>
  );
}

export function HybridBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-px text-2xs font-medium text-primary-text", className)}>
      <Link2 className="h-3 w-3" /> Hybrid
    </span>
  );
}

const TONE: Record<ConnLink["status"], string> = {
  connected: "bg-success",
  syncing: "bg-primary",
  pending: "bg-primary/50",
  missing: "bg-muted-foreground/40",
  error: "bg-destructive",
};

/** One data connection (Ads / Catalog) on a country row: a dot, the label, and the ID or the reason it's missing. */
export function ConnChip({ label, link }: { label: string; link?: ConnLink }) {
  const l = link ?? { status: "missing" as const };
  const warn = l.status === "missing" || l.status === "error" || l.access === "viewer";
  const text =
    l.status === "connected" ? (l.access === "viewer" ? "View-only" : "Connected") : l.status === "syncing" ? "Syncing" : l.status === "pending" ? "Requested" : l.status === "error" ? "Needs attention" : "Not connected";
  const chip = (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-2xs", warn ? "text-muted-foreground" : "text-foreground")}>
      <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", l.access === "viewer" ? "bg-warning" : TONE[l.status])} />
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground">{text}</span>
    </span>
  );
  if (!l.note && !l.id) return chip;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="cursor-default rounded outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {chip}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-[260px] text-xs">
        {l.id && <p className="font-mono text-2xs text-muted-foreground">{l.id}</p>}
        {l.note && <p className={cn(l.id && "mt-1")}>{l.note}</p>}
      </TooltipContent>
    </Tooltip>
  );
}

/** A big selectable tile (marketplace, seller type). */
export function ChoiceTile({
  selected,
  onClick,
  icon,
  title,
  body,
  disabled,
  tag,
  className,
}: {
  selected: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  disabled?: boolean;
  tag?: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={selected}
      whileTap={disabled || reduce ? undefined : { scale: PRESS_SCALE }}
      className={cn(
        "relative flex w-full flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left transition-[border-color,box-shadow,background-color] duration-200",
        selected ? "border-primary/60 shadow-[0_0_0_3px_hsl(var(--primary)/0.12)]" : "border-border hover:border-primary/30 hover:bg-hover/40",
        disabled && "cursor-not-allowed opacity-55 hover:border-border hover:bg-card",
        className,
      )}
    >
      <span className="flex w-full items-center gap-3">
        {icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background">{icon}</span>}
        <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{title}</span>
        {tag}
        {!disabled && <span
          aria-hidden
          className={cn(
            "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
            selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
          )}
        >
          {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
        </span>}
      </span>
      {body && <span className="text-xs leading-relaxed text-muted-foreground">{body}</span>}
    </motion.button>
  );
}

/** A segmented choice for small option sets (3P / 1P / Hybrid). */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T | undefined; onChange: (v: T) => void; options: { id: T; label: string; hint?: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          title={o.hint}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-md px-3 py-1 text-xs font-medium transition-colors",
            value === o.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A small section header inside a step. */
export function StepSection({ title, aside, children, className }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card", className)}>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <h3 className="min-w-0 flex-1 text-sm font-medium text-foreground">{title}</h3>
        {aside}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/* ── Calm connect pieces (connect steps + review) ─────────────────────────────────────────────────────────────── */

/** A quiet group heading inside a step: what this group of connections brings in. */
export function GroupHeading({ title, hint, aside }: { title: ReactNode; hint?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {aside}
    </div>
  );
}

/**
 * One thing to connect, as a single calm card: a mark, a plain title, one line of why, and one action. Once done the
 * mark gets a check and whatever was found shows underneath (children).
 */
export function ConnectCard({
  icon,
  title,
  body,
  status = "idle",
  action,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  status?: "idle" | "done" | "pending";
  action?: ReactNode;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div layout={!reduce} transition={{ duration: 0.25 }} className={cn("overflow-hidden rounded-xl border bg-card transition-colors", status === "done" ? "border-success/30" : "border-border")}>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-background">
          {icon}
          {status !== "idle" && (
            <span
              className={cn(
                "absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-card",
                status === "done" ? "bg-success text-white" : "bg-primary/15 text-primary-text",
              )}
            >
              {status === "done" ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{title}</p>
          {body && <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
      </div>
      {children && <div className="border-t border-border bg-muted/20 px-4 py-3">{children}</div>}
    </motion.div>
  );
}

/** Whether a found store needs a look later (ads off, view-only, catalog missing or requested). */
export const needsLook = (c: { ads: ConnLink; catalog: ConnLink }) => c.ads.status !== "connected" || c.catalog.status !== "connected" || c.ads.access === "viewer";

/** The stores a connection found, as soft chips; the ones that need a look carry an amber dot and say why on hover. */
export function StoreChips({ countries }: { countries: { code: string; storeName: string; ads: ConnLink; catalog: ConnLink }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {countries.map((c) => {
        const look = needsLook(c);
        const notes = [c.ads.note, c.catalog.note].filter(Boolean) as string[];
        const chip = (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-2xs text-foreground"
            tabIndex={notes.length ? 0 : undefined}
          >
            <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", look ? "bg-warning" : "bg-success")} />
            {countryName(c.code)}
          </span>
        );
        if (!notes.length) return <span key={c.code}>{chip}</span>;
        return (
          <Tooltip key={c.code}>
            <TooltipTrigger asChild>{chip}</TooltipTrigger>
            <TooltipContent className="max-w-[260px] text-xs">{notes.join(" ")}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

/** "3 stores found · 1 to finish later" under a connected card. */
export function FoundSummary({ countries }: { countries: { code: string; storeName: string; ads: ConnLink; catalog: ConnLink }[] }) {
  const looks = countries.filter(needsLook);
  return (
    <div className="space-y-2">
      <p className="text-2xs text-muted-foreground">
        <span className="font-medium text-foreground">
          {countries.length} {countries.length === 1 ? "store" : "stores"} found
        </span>
        {looks.length > 0 && (
          <>
            {" "}
            · {looks.length} with something to finish later (hover the amber ones)
          </>
        )}
      </p>
      <StoreChips countries={countries} />
    </div>
  );
}
