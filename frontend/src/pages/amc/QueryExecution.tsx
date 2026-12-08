import { useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { parseISO, subDays } from "date-fns";
import { AmcPage } from "@/components/amc/AmcPage";
import { AMC_DATE_PRESETS, ChoiceField, FieldLabel, FormCard, SelectField } from "@/components/amc/AmcFormParts";
import { DateRangePicker, type Range } from "@/components/kit/DatePicker";
import { Field } from "@/components/kit/Field";
import { EmptyState, TableEmpty } from "@/components/kit/EmptyState";
import { StepFooter } from "@/components/kit/StepFooter";
import { DisabledReason } from "@/components/kit/DisabledReason";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TablePagination } from "@/components/tables/TablePagination";
import { AnxChevronDown, AnxClose, AnxSearch } from "@/components/icons";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { amcActions, amcId, useAmc } from "@/lib/amc/store";
import { AMC_NAME_RE, amcHour } from "@/lib/amc/format";
import {
  AMC_GROUPS,
  AMC_TIMEZONES,
  amcCampaigns,
  amcQueryDefs,
  isPTC,
  type AmcDay,
  type AmcFrequency,
  type AmcGroup,
  type AmcIncludedCampaign,
  type AmcTag,
} from "@/data/mockAMC";

type ExecType = "Once" | "Schedule";
const DAYS: AmcDay[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: amcHour(h) }));
const TYPE_ORDER: AmcTag[] = ["SP", "SB", "SD", "DSP"];

/**
 * AMC › Queries › a query's run page (the old query-execution page): name the run, run it once over a date range or
 * on a schedule, and optionally narrow it to chosen campaigns (Advanced settings). Opened from a query's Run, or from an
 * executed run / schedule name to run it again with the same settings (?executionId=&executionType=).
 */
export default function AMCQueryExecution() {
  const { instanceId = "", workflowId = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const amc = useAmc();
  const query = amcQueryDefs.find((q) => q.workflowId === workflowId);

  // re-running an executed query or a schedule starts from its settings
  const source = useMemo(() => {
    const id = params.get("executionId");
    const type = params.get("executionType");
    if (!id) return null;
    if (type === "Schedule") {
      const s = amc.schedules.find((x) => x.id === id);
      return s ? { type: "Schedule" as const, s } : null;
    }
    const e = amc.executions.find((x) => x.executionId === id);
    return e ? { type: "Once" as const, e } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [name, setName] = useState(source?.type === "Once" ? source.e.executionName : source?.type === "Schedule" ? source.s.scheduleName : query?.title ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [execType, setExecType] = useState<ExecType>(source?.type ?? "Once");
  const [range, setRange] = useState<Range>(() =>
    source?.type === "Once" ? { from: parseISO(source.e.timeWindowStart), to: parseISO(source.e.timeWindowEnd) } : { from: subDays(new Date(), 13), to: new Date() },
  );
  const [frequency, setFrequency] = useState<AmcFrequency>(source?.type === "Schedule" ? source.s.scheduleFrequency : "Daily");
  const [day, setDay] = useState<AmcDay>(source?.type === "Schedule" ? source.s.scheduleStartDay ?? "Sunday" : "Sunday");
  const [hour, setHour] = useState(source?.type === "Schedule" ? String(source.s.scheduleTime) : "0");
  const [timezone, setTimezone] = useState(source?.type === "Once" ? source.e.timeWindowTimeZone : source?.type === "Schedule" ? source.s.scheduleTimezone : AMC_TIMEZONES[0].value);
  const initialIncluded = source?.type === "Once" ? source.e.includedCampaigns : source?.type === "Schedule" ? source.s.includedCampaigns : [];
  const [included, setIncluded] = useState<AmcIncludedCampaign[]>(initialIncluded);
  const [advancedOpen, setAdvancedOpen] = useState(initialIncluded.length > 0);

  // Advanced settings: campaign types the query covers, the campaigns picked, and (path to conversion with DSP) the group
  const typeOptions = TYPE_ORDER.filter((t) => query?.tags.includes(t));
  const [campaignType, setCampaignType] = useState<AmcTag>(typeOptions[0] ?? "SP");
  const [group, setGroup] = useState<AmcGroup>(AMC_GROUPS[typeOptions[0] ?? "SP"][0]);
  const [picked, setPicked] = useState<string[]>([]);
  const showGroup = !!query && query.tags.includes("DSP") && isPTC(query.workflowId);
  const includedIds = new Set(included.map((c) => c.id));
  const nothingNew = picked.every((id) => includedIds.has(id));

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const initial = useRef(JSON.stringify({ name, execType, included }));
  const dirty = JSON.stringify({ name, execType, included }) !== initial.current;
  const guard = useLeaveGuard(dirty, "This run hasn't started — its settings will be lost if you leave.");

  const validateName = (v: string) => (!v ? "Add an execution name" : !AMC_NAME_RE.test(v) ? "Use only letters, numbers, spaces, _ and -" : null);
  const nameProblem = validateName(name);

  if (!query) {
    return (
      <AmcPage breadcrumbs={[{ label: "Queries", href: "/amc/queries" }, { label: "Run" }]}>
        <div className="rounded-lg border border-border bg-card">
          <EmptyState kind="error" title="This query isn't available" tip="It may not be set up on this instance. Pick a query from the library." action={{ label: "Back to queries", onClick: () => navigate("/amc/queries") }} />
        </div>
      </AmcPage>
    );
  }

  const changeType = (t: AmcTag) => {
    setCampaignType(t);
    setGroup(AMC_GROUPS[t][0]);
    setPicked([]);
  };

  const addCampaigns = () => {
    const list = amcCampaigns[campaignType];
    const fresh = picked
      .filter((id) => !includedIds.has(id))
      .map((id) => {
        const c = list.find((x) => x.campaignId === id)!;
        return { id, campaignType, campaignGroup: showGroup ? group : AMC_GROUPS[campaignType][0], campaignName: c.campaignName };
      });
    setIncluded((prev) => [...prev, ...fresh]);
    toast.success(`${fresh.length} campaign${fresh.length === 1 ? "" : "s"} included`);
  };

  const removeCampaign = (id: string) => {
    setIncluded((prev) => prev.filter((c) => c.id !== id));
    setPicked((prev) => prev.filter((x) => x !== id));
  };

  const execute = async () => {
    const problem = validateName(name);
    if (problem) {
      setNameError(problem);
      return;
    }
    await mockRequest();
    if (execType === "Once") {
      amcActions.addExecution({
        executionId: amcId("ex"),
        instanceId,
        workflowId,
        executionName: name,
        timeWindowStart: range.from.toISOString(),
        timeWindowEnd: range.to.toISOString(),
        timeWindowTimeZone: timezone,
        executionCategory: "AD_HOC",
        status: "PENDING",
        creationTime: new Date().toISOString(),
        includedCampaigns: included,
      });
    } else {
      amcActions.addSchedule({
        id: amcId("sc"),
        instanceId,
        workflowId,
        scheduleName: name,
        scheduleFrequency: frequency,
        scheduleStartDay: frequency === "Weekly" ? day : undefined,
        scheduleTime: Number(hour),
        scheduleTimezone: timezone,
        scheduleStatus: true,
        includedCampaigns: included,
      });
    }
  };
  const afterExecute = () => {
    initial.current = JSON.stringify({ name, execType, included });
    if (execType === "Once") {
      toast.success("Query is running", { description: `${name} · it shows in Executed Queries`});
      navigate("/amc/executed");
    } else {
      toast.success("Schedule created", { description: `${name} · ${frequency === "Weekly" ? `${day}s` : "daily"} at ${amcHour(Number(hour))}` });
      navigate("/amc/schedules");
    }
  };

  const paged = included.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AmcPage layout="flow" breadcrumbs={[{ label: "Queries", href: "/amc/queries" }, { label: query.title }]}>
      <FormCard title={query.title} description={query.description}>
        <div className="grid max-w-3xl grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Execution name" hint="Only letters, numbers, spaces, _ and - are allowed." error={nameError} className="md:col-span-2">
            <Input
              id="amc-exec-name"
              value={name}
              placeholder="e.g. Path to Conversion Nov 2026"
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(validateName(e.target.value));
              }}
              onBlur={() => setNameError(validateName(name))}
            />
          </Field>

          <ChoiceField
            name="exec-type"
            label="Execution type"
            info="Run the query once over a date range, or on a repeating schedule."
            value={execType}
            onChange={setExecType}
            options={[
              { value: "Once", label: "Once" },
              { value: "Schedule", label: "Schedule" },
            ]}
          />
          <div className="hidden md:block" />

          {execType === "Once" ? (
            <div>
              <FieldLabel info="Select the date range for which you want to run the query. You can select a predefined range or a custom range.">Dates</FieldLabel>
              <DateRangePicker variant="field" value={range} onChange={setRange} presets={AMC_DATE_PRESETS} disabled={{ after: new Date() }} />
            </div>
          ) : (
            <>
              <SelectField id="amc-freq" label="Schedule" info="Select the frequency at which you want to run the query" value={frequency} onChange={setFrequency} options={[{ value: "Daily", label: "Daily" }, { value: "Weekly", label: "Weekly" }]} />
              {frequency === "Weekly" && <SelectField id="amc-day" label="Day" info="Select a day to schedule the query" value={day} onChange={setDay} options={DAYS.map((d) => ({ value: d, label: d }))} />}
              <SelectField id="amc-hour" label="Time" info="Select a time of the day to schedule the query" value={hour} onChange={setHour} options={HOURS} />
            </>
          )}
          <SelectField id="amc-tz" label="Time zone" info="Select the time zone in which you want to run the query" value={timezone} onChange={setTimezone} options={AMC_TIMEZONES} />
        </div>
      </FormCard>

      <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
        <section className="rounded-lg border border-border bg-card">
          <CollapsibleTrigger className="flex w-full items-center gap-2 px-5 py-3.5 text-left">
            <AnxChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", !advancedOpen && "-rotate-90")} />
            <span className="text-sm font-semibold text-foreground">Advanced settings</span>
            <span className="text-xs text-muted-foreground">{included.length ? `${included.length} campaign${included.length === 1 ? "" : "s"} included` : "All campaigns included"}</span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-5 border-t border-border px-5 py-5">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-40">
                  <SelectField id="amc-ctype" label="Campaign type" value={campaignType} onChange={changeType} options={typeOptions.map((t) => ({ value: t, label: t }))} />
                </div>
                <div className="w-[320px]">
                  <FieldLabel>Campaign ID / name</FieldLabel>
                  <CampaignPicker type={campaignType} selected={picked} onChange={setPicked} />
                </div>
                {showGroup && (
                  <div className="w-40">
                    <SelectField id="amc-group" label="Group" info="The group the campaigns are filed under in the path-to-conversion results" value={group} onChange={setGroup} options={AMC_GROUPS[campaignType].map((g) => ({ value: g, label: g }))} />
                  </div>
                )}
                <Button size="xs" onClick={addCampaigns} disabled={nothingNew} aria-describedby={nothingNew ? "amc-add-why" : undefined}>
                  Add
                </Button>
                <DisabledReason id="amc-add-why" reason={nothingNew ? (picked.length ? "These campaigns are already included" : "Pick campaigns to add") : null} className="h-8" />
              </div>

              <div>
                <h3 className="text-xs font-semibold text-foreground">Included campaigns</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  The query will run for the campaigns listed here{showGroup ? " and then split the results by their groups" : ""}. Leave it empty to include every campaign.
                </p>
              </div>
              <div className="overflow-hidden rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-card hover:bg-card">
                      <TableHead className="w-[140px]">Campaign type</TableHead>
                      <TableHead>Campaign name</TableHead>
                      <TableHead className="w-[140px]">Group</TableHead>
                      <TableHead className="w-[72px] text-right">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paged.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="text-muted-foreground">{c.campaignType}</TableCell>
                        <TableCell>
                          <span className="font-medium text-foreground">{c.campaignName}</span>
                          <span className="ml-2 text-2xs text-faint">{c.id}</span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{c.campaignGroup}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.campaignName}`} title="Remove" onClick={() => removeCampaign(c.id)}>
                            <AnxClose />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {included.length === 0 && <TableEmpty colSpan={4} compact title="All campaigns included" tip="Add campaigns above to run the query on just those." />}
                  </TableBody>
                </Table>
                {included.length > pageSize && <TablePagination page={page} pageSize={pageSize} totalItems={included.length} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />}
              </div>
            </div>
          </CollapsibleContent>
        </section>
      </Collapsible>

      <StepFooter
        onBack={() => guard(() => (window.history.length > 1 ? navigate(-1) : navigate("/amc/queries")))}
        backLabel="Cancel"
        nextLabel="Execute"
        nextMorph={{ working: execType === "Once" ? "Starting…" : "Scheduling…", done: execType === "Once" ? "Started" : "Scheduled" }}
        nextAction={execute}
        onNext={afterExecute}
        nextDisabled={!!nameProblem}
        reason={nameProblem}
        onPointReason={() => {
          setNameError(nameProblem);
          document.getElementById("amc-exec-name")?.focus();
        }}
      />
    </AmcPage>
  );
}

/** Pick campaigns of one type by name or ID. "All" ticks every campaign of the type. */
function CampaignPicker({ type, selected, onChange }: { type: AmcTag; selected: string[]; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState("");
  const list = amcCampaigns[type];
  const shown = list.filter((c) => !q || c.campaignName.toLowerCase().includes(q.toLowerCase()) || c.campaignId.includes(q));
  const all = list.length > 0 && list.every((c) => selected.includes(c.campaignId));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <Popover onOpenChange={(o) => !o && setQ("")}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-8 w-full items-center gap-2 rounded-md border border-input bg-field px-2.5 text-left text-xs transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary/50"
        >
          <span className={cn("min-w-0 flex-1 truncate", selected.length ? "text-foreground" : "text-muted-foreground")}>
            {selected.length ? (all ? `All ${type} campaigns` : `${selected.length} selected`) : "Select campaigns"}
          </span>
          <AnxChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
        <div className="flex items-center gap-2 border-b border-border px-2.5">
          <AnxSearch className="h-3.5 w-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or ID…" className="h-8 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground" aria-label="Search campaigns" />
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {!q && (
            <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-hover">
              <Checkbox checked={all} onCheckedChange={() => onChange(all ? [] : list.map((c) => c.campaignId))} />
              <span className="font-medium text-foreground">All</span>
            </label>
          )}
          {shown.map((c) => (
            <label key={c.campaignId} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-hover">
              <Checkbox checked={selected.includes(c.campaignId)} onCheckedChange={() => toggle(c.campaignId)} />
              <span className="min-w-0 flex-1 truncate text-foreground">{c.campaignName}</span>
              <span className="shrink-0 text-2xs text-faint">{c.campaignId}</span>
            </label>
          ))}
          {shown.length === 0 && <p className="px-2 py-3 text-center text-xs text-muted-foreground">No campaigns match “{q}”</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
