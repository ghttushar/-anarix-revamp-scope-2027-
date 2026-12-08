import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { subDays } from "date-fns";
import { AmcPage } from "@/components/amc/AmcPage";
import { AMC_DATE_PRESETS, ChoiceField, FieldLabel, FormCard, SelectField } from "@/components/amc/AmcFormParts";
import { DateRangePicker, type Range } from "@/components/kit/DatePicker";
import { Field } from "@/components/kit/Field";
import { EmptyState } from "@/components/kit/EmptyState";
import { StepFooter } from "@/components/kit/StepFooter";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { amcActions, amcId, useAmc } from "@/lib/amc/store";
import { AMC_NAME_RE } from "@/lib/amc/format";
import { AMC_TIMEZONES, amcQueryDefs } from "@/data/mockAMC";

/** AMC › Audiences › create an audience from an audience query: its window, name, description and auto-adjusting dates. */
export default function AMCAudienceCreation() {
  const { queryId = "" } = useParams();
  const navigate = useNavigate();
  const amc = useAmc();
  const query = amcQueryDefs.find((q) => q.id === queryId && q.kind === "audience");

  const [range, setRange] = useState<Range>({ from: subDays(new Date(), 13), to: new Date() });
  const [timezone, setTimezone] = useState(AMC_TIMEZONES[0].value);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [descError, setDescError] = useState<string | null>(null);
  const [autoAdjust, setAutoAdjust] = useState<"yes" | "no">("yes");

  const initial = useRef(JSON.stringify({ name: "", description: "" }));
  const dirty = JSON.stringify({ name, description }) !== initial.current;
  const guard = useLeaveGuard(dirty, "This audience isn't created yet — its name and description will be lost if you leave.");

  const checkName = (v: string) => (!v ? "Add an audience name" : !AMC_NAME_RE.test(v) ? "Use only letters, numbers, spaces, _ and -" : null);
  const checkDesc = (v: string) => (v.trim() ? null : "Add a description");
  const problem = checkName(name) ?? checkDesc(description);

  if (!query) {
    return (
      <AmcPage breadcrumbs={[{ label: "Audiences", href: "/amc/audiences" }, { label: "Create audience" }]}>
        <div className="rounded-lg border border-border bg-card">
          <EmptyState kind="error" title="This audience query isn't available" tip="Pick an audience query from the library." action={{ label: "Back to audiences", onClick: () => navigate("/amc/audiences") }} />
        </div>
      </AmcPage>
    );
  }

  const create = async () => {
    await mockRequest();
    const now = new Date().toISOString();
    amcActions.addAudience({
      id: amcId("au"),
      instanceId: amc.instanceId ?? "",
      queryId: query.id,
      audienceExecutionName: name,
      description: description.trim(),
      timeWindowStart: range.from.toISOString(),
      timeWindowEnd: range.to.toISOString(),
      creationTime: now,
      audienceCount: null,
      audienceExecutionStatus: "PENDING",
      updatedAt: now,
      isAutoAdjustDateEnabled: autoAdjust === "yes",
    });
  };
  const afterCreate = () => {
    initial.current = JSON.stringify({ name, description });
    toast.success("Audience is being created", { description: `${name} · it shows in Created Audiences`, link: { label: "Created Audiences", to: "/amc/created-audiences" } });
    navigate("/amc/created-audiences");
  };

  return (
    <AmcPage layout="flow" breadcrumbs={[{ label: "Audiences", href: "/amc/audiences" }, { label: query.title }]}>
      <FormCard title={query.title} description={query.description}>
        <div className="grid max-w-3xl grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <FieldLabel info="Select the date range for which you want to create the audience. You can select a predefined range or a custom range.">Dates</FieldLabel>
            <DateRangePicker variant="field" value={range} onChange={setRange} presets={AMC_DATE_PRESETS} disabled={{ after: new Date() }} />
          </div>
          <SelectField id="amc-aud-tz" label="Time zone" info="Select the time zone in which you want to create the audience." value={timezone} onChange={setTimezone} options={AMC_TIMEZONES} />

          <Field label="Audience name" hint="Only letters, numbers, spaces, _ and - are allowed." error={nameError} className="md:col-span-2">
            <Input
              id="amc-aud-name"
              value={name}
              placeholder="e.g. Path-to-Conversion-Nov-2026"
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(checkName(e.target.value));
              }}
              onBlur={() => setNameError(checkName(name))}
            />
          </Field>
          <Field label="Description" error={descError} className="md:col-span-2">
            <Textarea
              id="amc-aud-desc"
              rows={5}
              className="resize-none"
              value={description}
              placeholder="Description of the audience created"
              onChange={(e) => {
                setDescription(e.target.value);
                if (descError) setDescError(checkDesc(e.target.value));
              }}
              onBlur={() => setDescError(checkDesc(description))}
            />
          </Field>
          <ChoiceField
            name="auto-adjust"
            label="Auto adjust date"
            info="If yes, the selected date range is adjusted to the date of each run."
            value={autoAdjust}
            onChange={setAutoAdjust}
            options={[
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
            ]}
          />
        </div>
      </FormCard>

      <StepFooter
        onBack={() => guard(() => (window.history.length > 1 ? navigate(-1) : navigate("/amc/audiences")))}
        backLabel="Cancel"
        nextLabel="Create"
        nextMorph={{ working: "Creating…", done: "Created" }}
        nextAction={create}
        onNext={afterCreate}
        nextDisabled={!!problem}
        reason={problem}
        onPointReason={() => {
          const n = checkName(name);
          if (n) {
            setNameError(n);
            document.getElementById("amc-aud-name")?.focus();
          } else {
            setDescError(checkDesc(description));
            document.getElementById("amc-aud-desc")?.focus();
          }
        }}
      />
    </AmcPage>
  );
}
