import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Plug, RefreshCw, SearchX } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { EASE } from "@/lib/motion";
import { startBoot, type PageMock } from "@/lib/mockStates";
import { GhostChart } from "./GhostChart";
import { Odometer } from "./Odometer";
import { AanSays } from "./AanSays";

/**
 * Loading / empty without touching any page: finds the data regions inside `root` (table bodies, charts, KPI cards),
 * hides only their data, and portals a designed overlay into each. The page's own layout, headers, labels, filters and
 * navigation stay usable. When loading ends, the hosts get `data-st-reveal` for a moment so the data rises in.
 */
type Kind = "table" | "chart" | "kpi";
interface Region { host: HTMLElement; kind: Kind; top: number; bottom: number; height: number; label: string | null; wide: boolean; key: string }

const SELECTORS: { kind: Kind; sel: string }[] = [
  { kind: "table", sel: "[data-table-frame]" },
  { kind: "chart", sel: ".recharts-responsive-container" },
  { kind: "kpi", sel: "[data-kpi-card]" },
  { kind: "kpi", sel: "[data-period] > .grid:last-child" }, // Profitability dashboard period cards: the metric grid under the header
];

let seq = 0;
const keyOf = new WeakMap<HTMLElement, string>();

/** The chart's own title, if a nearby heading names it ("Performance Overview", "GMV"…). */
function labelFor(host: HTMLElement): string | null {
  let p: HTMLElement | null = host.parentElement;
  for (let i = 0; i < 5 && p; i++, p = p.parentElement) {
    const h = Array.from(p.querySelectorAll<HTMLElement>("h1,h2,h3,h4,[data-chart-title]")).find((e) => !host.contains(e));
    const t = h?.textContent?.trim();
    if (t && t.length <= 32) return t;
  }
  return null;
}

function scan(root: HTMLElement): Region[] {
  const out: Region[] = [];
  for (const { kind, sel } of SELECTORS) {
    root.querySelectorAll<HTMLElement>(sel).forEach((host) => {
      if (host.closest("[data-st-veil]")) return;
      if (kind === "chart" && host.closest("[data-kpi-card]")) return; // sparkline inside a KPI: the KPI veil covers it
      if (!keyOf.has(host)) keyOf.set(host, `v${++seq}`);
      let top = 0;
      let bottom = 0;
      if (kind === "table") {
        const tbody = host.querySelector("tbody");
        if (!tbody) return;
        tbody.setAttribute("data-st-hide", "rows");
        host.querySelector("tfoot")?.setAttribute("data-st-hide", "rows"); // totals row
        const thead = host.querySelector("thead");
        top = thead ? thead.getBoundingClientRect().bottom - host.getBoundingClientRect().top : 0;
        // stop at the table's own bottom, so the pagination footer under it stays visible and usable
        const table = host.querySelector("table");
        if (table) bottom = Math.max(0, host.getBoundingClientRect().bottom - table.getBoundingClientRect().bottom);
      } else {
        host.setAttribute("data-st-hide", "");
      }
      host.setAttribute("data-st-host", "");
      const rect = host.getBoundingClientRect();
      out.push({
        host,
        kind,
        top,
        bottom,
        height: rect.height - top - bottom,
        label: kind === "chart" ? labelFor(host) : null,
        wide: rect.width > 360,
        key: keyOf.get(host)!,
      });
    });
  }
  return out;
}

function clear(root: HTMLElement, reveal: boolean) {
  const hosts = Array.from(root.querySelectorAll<HTMLElement>("[data-st-host]"));
  hosts.forEach((el) => el.removeAttribute("data-st-host"));
  root.querySelectorAll("[data-st-hide]").forEach((el) => el.removeAttribute("data-st-hide"));
  if (!reveal) return;
  hosts.forEach((el) => el.setAttribute("data-st-reveal", ""));
  window.setTimeout(() => hosts.forEach((el) => el.removeAttribute("data-st-reveal")), 900);
}

export function DataVeil({ root, mode }: { root: RefObject<HTMLElement>; mode: PageMock }) {
  const [regions, setRegions] = useState<Region[]>([]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let timer = 0;
    const run = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        let next = scan(el);
        // Partial: every other region keeps its data (a lone region is the one that's missing).
        if (mode === "partial") {
          const all = next;
          next = all.length === 1 ? all : all.filter((_, i) => i % 2 === 1);
          all.filter((r) => !next.includes(r)).forEach((r) => {
            r.host.removeAttribute("data-st-host");
            r.host.removeAttribute("data-st-hide");
            r.host.querySelectorAll("[data-st-hide]").forEach((x) => x.removeAttribute("data-st-hide"));
          });
        }
        if (next.length) startBoot();
        setRegions((prev) =>
          prev.length === next.length &&
          prev.every((r, i) => r.host === next[i].host && Math.abs(r.top - next[i].top) < 1 && Math.abs(r.bottom - next[i].bottom) < 1 && Math.abs(r.height - next[i].height) < 8 && r.label === next[i].label)
            ? prev
            : next,
        );
      }, 40);
    };
    run();
    const mo = new MutationObserver((muts) => {
      // ignore our own overlay updates
      if (muts.every((m) => (m.target as HTMLElement).closest?.("[data-st-veil]"))) return;
      run();
    });
    mo.observe(el, { childList: true, subtree: true });
    window.addEventListener("resize", run);
    return () => {
      mo.disconnect();
      window.removeEventListener("resize", run);
      window.clearTimeout(timer);
      clear(el, mode === "loading");
      setRegions([]);
    };
  }, [root, mode]);

  return (
    <>
      {regions.map((r) =>
        createPortal(
          <div data-st-veil className={cn("absolute inset-x-0 z-[5] overflow-hidden", r.kind === "table" && "bg-card")} style={{ top: r.top, bottom: r.bottom }}>
            {mode === "loading" ? <Loading region={r} /> : mode === "partial" ? <Missing region={r} /> : <Empty region={r} />}
          </div>,
          r.host,
          r.key,
        ),
      )}
    </>
  );
}

const CHART_LINES = ["Connecting the dots…", "Plotting something nice…", "Warming up the trend line…", "Drawing you a picture…"];
const TABLE_LINES = ["Rows are lining up", "Rows doing their warm-up", "Lining up your rows"];
const seedOf = (key: string) => parseInt(key.slice(1), 10) || 0;

function Pulse({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-2.5 py-1 text-2xs text-muted-foreground shadow-sm backdrop-blur">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
      </span>
      {children}
    </span>
  );
}

function Loading({ region }: { region: Region }) {
  const reduce = useReducedMotion();
  const n = seedOf(region.key);
  const fade = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
    : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, ease: EASE } };

  if (region.kind === "kpi") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-0.5" role="status" aria-label="Counting">
        <Odometer pattern={region.wide ? "88,888.88" : "88,888"} className="font-heading text-lg font-semibold text-foreground/70" />
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">counting</span>
      </div>
    );
  }

  if (region.kind === "chart") {
    return (
      <div className="relative h-full" role="status" aria-label="Chart loading">
        <GhostChart variant="loading" />
        <motion.div {...fade} className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
          {region.label && <span className="text-2xs font-medium uppercase tracking-wide text-muted-foreground">{region.label}</span>}
          <span className="font-heading text-2xl font-semibold tracking-tight text-foreground/85">{CHART_LINES[n % CHART_LINES.length]}</span>
          <Pulse>Data on its way</Pulse>
        </motion.div>
      </div>
    );
  }

  // table: ghost rows whose bars fill in a stagger, with the headline sitting in the body
  const rows = Math.max(3, Math.min(8, Math.floor(region.height / 40)));
  const tall = region.height > 420;
  return (
    <div className="relative h-full" role="status" aria-label="Rows loading">
      <div aria-hidden className="absolute inset-0 flex flex-col">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex h-10 shrink-0 items-center gap-4 border-b border-border/50 px-4">
            {[18, 30, 14, 22, 12].map((w, j) => (
              <span key={j} className="relative h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]" style={{ width: `${w - ((i + j) % 3) * 2}%` }}>
                <span className="st-ghost-fill absolute inset-0 rounded-full bg-primary/30" style={{ animationDelay: `${i * 0.12 + j * 0.06}s` }} />
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className={cn("absolute inset-0 flex flex-col items-center px-4 text-center", tall ? "justify-start pt-16" : "justify-center")}>
        <motion.div {...fade} className="flex flex-col items-center gap-1.5 rounded-2xl bg-card/80 px-6 py-4 shadow-[0_0_40px_20px_hsl(var(--card)/0.8)] backdrop-blur-[2px]">
          <span className="font-heading text-2xl font-semibold tracking-tight text-foreground">{TABLE_LINES[n % TABLE_LINES.length]}</span>
          <span className="flex items-baseline gap-1 text-xs text-muted-foreground">
            <Odometer pattern="8,888" className="font-medium text-primary-text" /> rows on the way
          </span>
        </motion.div>
      </div>
    </div>
  );
}

function ConnectButton() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate("/settings/accounts")}
      className="inline-flex h-7 items-center gap-1.5 rounded-full bg-primary px-3 text-2xs font-medium text-primary-foreground shadow-[0_6px_16px_-8px_hsl(var(--primary)/0.8)] hover:bg-primary/90"
    >
      <Plug className="h-3 w-3" /> Connect account
    </button>
  );
}

function Empty({ region }: { region: Region }) {
  if (region.kind === "kpi") {
    return (
      <div className="flex h-full items-center justify-center gap-2" title="Connect an account to see this">
        <span className="border-b border-dashed border-muted-foreground/40 font-heading text-lg leading-none text-muted-foreground/60">—</span>
        {region.wide && <span className="text-2xs text-muted-foreground">Numbers show up once an account is connected</span>}
      </div>
    );
  }

  if (region.kind === "chart") {
    return (
      <div className="relative h-full">
        <GhostChart variant="empty" />
        <span className="absolute left-3 top-2 rounded-full border border-dashed border-border px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">Preview</span>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-4 text-center">
          <span className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl border border-dashed border-primary/40 bg-card text-primary-text">
            <Plug className="h-4 w-4" />
          </span>
          <span className="font-heading text-xl font-semibold text-foreground">Nothing to plot yet</span>
          <span className="max-w-[280px] text-2xs text-muted-foreground">
            {region.label ? `${region.label} draws itself` : "This chart draws itself"} once an account is connected.
          </span>
          <span className="mt-1.5"><ConnectButton /></span>
        </div>
      </div>
    );
  }

  const tall = region.height > 420;
  return (
    <div className={cn("flex h-full flex-col items-center gap-4 px-6 py-5", tall ? "justify-start pt-10" : "justify-center")}>
      <div aria-hidden className="flex w-full max-w-xl flex-col gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex h-9 items-center gap-4 rounded-lg border border-dashed border-border px-3" style={{ opacity: 1 - i * 0.28 }}>
            {[16, 28, 12, 20].map((w, j) => (
              <span key={j} className="h-1.5 rounded-full bg-foreground/[0.06]" style={{ width: `${w}%` }} />
            ))}
          </div>
        ))}
      </div>
      <AanSays text="Connect an account and I'll fill these in myself." delay={300} actions={<ConnectButton />} />
    </div>
  );
}

const MISSING_TIP = "Might be because there's no data for the selected range. Change the metrics or try refreshing.";

function RefreshButton() {
  return (
    <button
      type="button"
      onClick={() => toast.info("Refreshed", { description: "Still nothing for this range. Try a wider date range or other metrics." })}
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-2xs font-medium text-foreground shadow-sm hover:bg-hover"
    >
      <RefreshCw className="h-3 w-3" /> Refresh
    </button>
  );
}

/** Partial: this region came back empty while the rest of the page has data. */
function Missing({ region }: { region: Region }) {
  if (region.kind === "kpi") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center" title={`Couldn't find data. ${MISSING_TIP}`}>
        <span className="font-heading text-lg leading-none text-muted-foreground/60">—</span>
        <span className="text-2xs text-muted-foreground">Couldn't find data</span>
      </div>
    );
  }
  const tall = region.kind === "table" && region.height > 420;
  return (
    <div className="relative h-full">
      {region.kind === "chart" && <GhostChart variant="empty" />}
      <div className={cn("absolute inset-0 flex flex-col items-center gap-1.5 px-4 text-center", tall ? "justify-start pt-16" : "justify-center")}>
        <span className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
          <SearchX className="h-4 w-4" />
        </span>
        <span className="font-heading text-xl font-semibold text-foreground">Couldn't find data</span>
        <span className="max-w-[320px] text-2xs text-muted-foreground">{MISSING_TIP}</span>
        <span className="mt-1.5"><RefreshButton /></span>
      </div>
    </div>
  );
}
