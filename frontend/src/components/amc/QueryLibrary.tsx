import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AmcPage } from "./AmcPage";
import { QueryCard } from "./QueryCard";
import { CustomRequestForm } from "./CustomRequestForm";
import { AmcStatus } from "./AmcStatus";
import { BarChip, BarSegmented, SectionBar } from "@/components/bars";
import { EmptyState } from "@/components/kit/EmptyState";
import { Button } from "@/components/ui/button";
import { usePersistentState } from "@/hooks/usePersistentState";
import { amcQueryDefs, AMC_TAG_LABEL, type AmcQueryDef, type AmcQueryKind, type AmcTag } from "@/data/mockAMC";
import { useAmc } from "@/lib/amc/store";

type Tab = "default" | "custom";
const TAGS: AmcTag[] = ["SP", "SB", "SD", "DSP"];

const COPY: Record<AmcQueryKind, { noun: string; tabs: [string, string]; ask: string; action: string; emptyTitle: string; emptyTip: string }> = {
  data: {
    noun: "queries",
    tabs: ["Default queries", "Custom queries"],
    ask: "Looking for a custom query?",
    action: "Run",
    emptyTitle: "No default queries",
    emptyTip: "No default queries found for this instance or for the search. Request a custom query instead.",
  },
  audience: {
    noun: "audiences",
    tabs: ["Default audience", "Custom audience"],
    ask: "Looking for an audience?",
    action: "Create",
    emptyTitle: "No default audiences",
    emptyTip: "No default audiences found for this instance or for the search. Request a custom audience instead.",
  },
};

/**
 * The AMC query library, shared by Queries and Audiences: Default (Anarix's ready-made queries, searchable and
 * filterable by ad type) and Custom (queries built for this account, plus requests sent to the Anarix team, and the
 * request form). Run opens the query's run page; Create opens the audience form.
 */
export function QueryLibrary({ kind }: { kind: AmcQueryKind }) {
  const c = COPY[kind];
  const amc = useAmc();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "custom" ? "custom" : "default";
  const setTab = (t: Tab) => setParams(t === "custom" ? { tab: "custom" } : {}, { replace: true });
  const [search, setSearch] = usePersistentState(`amc:${kind}:search`, "");
  const [tags, setTags] = usePersistentState<AmcTag[]>(`amc:${kind}:tags`, []);
  const [showForm, setShowForm] = useState(false);
  const instanceId = amc.instanceId ?? "";

  const open = (q: AmcQueryDef) =>
    kind === "data" ? navigate(`/amc/query-execution/${instanceId}/${q.workflowId}`) : navigate(`/amc/create-audience/${q.id}`);

  const defaults = useMemo(() => {
    const s = search.trim().toLowerCase();
    // a query must carry every ticked ad type (the old "Filter by Tags")
    return amcQueryDefs.filter((q) => q.kind === kind && q.access === "default" && tags.every((t) => q.tags.includes(t)) && (!s || q.title.toLowerCase().includes(s)));
  }, [kind, search, tags]);
  const customs = amcQueryDefs.filter((q) => q.kind === kind && q.access === "custom" && q.instanceId === instanceId);
  const requests = amc.requests.filter((r) => r.kind === kind && r.instanceId === instanceId);
  const hasCustom = customs.length + requests.length > 0;
  const formShown = tab === "custom" && (showForm || !hasCustom);

  return (
    <AmcPage search={tab === "default" ? { value: search, onChange: setSearch, placeholder: "Search by title" } : undefined}>
      <SectionBar
        title={tab === "default" ? c.tabs[0] : c.tabs[1]}
        context={tab === "default" ? `${defaults.length} ${c.noun}` : formShown ? c.ask : `${customs.length + requests.length} ${c.noun} and requests`}
      >
        {tab === "default" ? (
          <BarChip
            multiple
            min={0}
            label="Ad type"
            value={tags}
            onChange={(v) => setTags(v as AmcTag[])}
            options={TAGS.map((t) => ({ value: t, label: AMC_TAG_LABEL[t], short: t }))}
            summary={(sel) => (sel.length ? sel.map((o) => o.short).join(", ") : "All")}
            heading="Show queries that cover every ticked type"
            align="end"
          />
        ) : (
          hasCustom && (
            <Button size="xs" variant={showForm ? "text" : "outline"} onClick={() => setShowForm((x) => !x)}>
              {showForm ? "Back to list" : "New request"}
            </Button>
          )
        )}
        <BarSegmented
          aria-label="Library"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setShowForm(false);
          }}
          items={[
            { value: "default", label: c.tabs[0] },
            { value: "custom", label: c.tabs[1] },
          ]}
        />
      </SectionBar>

      {tab === "default" ? (
        defaults.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {defaults.map((q) => (
              <QueryCard key={q.id} title={q.title} description={q.description} tags={q.tags} actionLabel={c.action} onAction={() => open(q)} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState
              kind={search || tags.length ? "no-results" : "empty"}
              title={c.emptyTitle}
              tip={c.emptyTip}
              action={{ label: kind === "data" ? "Request a custom query" : "Request a custom audience", onClick: () => { setTab("custom"); setShowForm(true); } }}
              secondary={search || tags.length ? { label: "Clear search and filters", onClick: () => { setSearch(""); setTags([]); } } : undefined}
            />
          </div>
        )
      ) : formShown ? (
        <CustomRequestForm kind={kind} instanceId={instanceId} onSent={() => setShowForm(false)} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {customs.map((q) => (
            <QueryCard key={q.id} title={q.title} description={q.description} tags={q.tags} actionLabel={c.action} onAction={() => open(q)} />
          ))}
          {requests.map((r) => (
            <QueryCard key={r.id} title={r.title} description={r.description} status={<AmcStatus status={r.status} />} />
          ))}
        </div>
      )}
    </AmcPage>
  );
}
