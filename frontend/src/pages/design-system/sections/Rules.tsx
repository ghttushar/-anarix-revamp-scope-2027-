import { RULES } from "../rules";
import type { Rule } from "../rules/types";

const COLUMNS = "grid grid-cols-[40px_minmax(0,1.5fr)_minmax(0,1.6fr)_minmax(0,1.3fr)] gap-x-6 px-5";

function RuleRow({ n, r }: { n: string; r: Rule }) {
  return (
    <li id={`rule-${n}`} className={`${COLUMNS} scroll-mt-20 border-t border-border py-4 text-xs text-foreground first:border-t-0`}>
      <span className="text-sm tabular-nums text-muted-foreground">{n}</span>
      <div className="min-w-0">
        <p className="text-sm font-medium leading-snug">{r.rule}</p>
        {r.why && <p className="mt-1 leading-relaxed text-muted-foreground">{r.why}</p>}
        {r.code && (
          <ul className="mt-2 space-y-0.5">
            {r.code.map((c) => <li key={c} className="break-words font-mono text-2xs text-muted-foreground">{c}</li>)}
          </ul>
        )}
      </div>
      <dl className="min-w-0 space-y-1.5">
        {r.values?.map(([k, val], i) => (
          <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="break-words tabular-nums">{val}</dd>
          </div>
        ))}
      </dl>
      <div className="min-w-0 space-y-2 leading-relaxed">
        {r.yes && <p><span className="font-medium text-success">Right:</span> {r.yes}</p>}
        {r.no && <p><span className="font-medium text-destructive">Wrong:</span> {r.no}</p>}
      </div>
    </li>
  );
}

/** Every UI and interaction rule, numbered, with its exact values, its reason and where it lives in the code. */
export default function Rules() {
  return (
    <div className="space-y-14">
      {RULES.map((g, gi) => (
        <section key={g.title} data-ds-group={g.title}>
          <h3 className="font-heading text-base font-semibold text-foreground">{gi + 1}. {g.title}</h3>
          {g.note && <p className="mt-0.5 max-w-[72ch] text-xs text-muted-foreground">{g.note}</p>}
          {g.figure && <div className="mt-4">{g.figure}</div>}
          {g.rules.length > 0 && (
            <div className={`${g.figure ? "mt-6" : "mt-4"} rounded-lg bg-card shadow-card`}>
              <div aria-hidden className={`${COLUMNS} border-b border-border py-2.5 text-2xs font-medium text-muted-foreground`}>
                <span /><span>Rule</span><span>Exact values</span><span>In practice</span>
              </div>
              <ol>{g.rules.map((r, i) => <RuleRow key={r.rule} n={`${gi + 1}.${i + 1}`} r={r} />)}</ol>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
