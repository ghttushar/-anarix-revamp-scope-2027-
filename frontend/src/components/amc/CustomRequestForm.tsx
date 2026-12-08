import { useState } from "react";
import { format } from "date-fns";
import { DateField } from "@/components/kit/DatePicker";
import { Field, useFieldValidation } from "@/components/kit/Field";
import { DisabledReason } from "@/components/kit/DisabledReason";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import type { AmcQueryKind } from "@/data/mockAMC";
import { amcActions, amcId } from "@/lib/amc/store";

const COPY: Record<AmcQueryKind, { heading: string; sub: string; titleLabel: string; titlePlaceholder: string }> = {
  data: {
    heading: "Custom query",
    sub: "Provide custom query details, and the Anarix team will reach out to you shortly for assistance.",
    titleLabel: "Query title",
    titlePlaceholder: "Name of the query",
  },
  audience: {
    heading: "Custom audience",
    sub: "Provide custom audience details, and the Anarix team will reach out to you shortly for assistance.",
    titleLabel: "Audience name",
    titlePlaceholder: "Name of the audience",
  },
};

const nowDate = () => format(new Date(), "yyyy-MM-dd");
const nowTime = () => format(new Date(), "HH:mm");

/** Ask the Anarix team for a custom query or audience: what it should answer, and when they can reach you. */
export function CustomRequestForm({ kind, instanceId, onSent }: { kind: AmcQueryKind; instanceId: string; onSent: () => void }) {
  const c = COPY[kind];
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(nowDate);
  const [time, setTime] = useState(nowTime);
  const [sending, setSending] = useState(false);
  const v = useFieldValidation({
    title: (x) => (x.trim() ? null : `Add a ${c.titleLabel.toLowerCase()}`),
    description: (x) => (x.trim() ? null : "Describe the request you're looking for"),
  });
  useLeaveGuard(Boolean(title.trim() || description.trim()), "Your request hasn't been sent and will be cleared if you leave.");

  const today = nowDate();
  const minTime = date === today ? nowTime() : undefined;
  const missing = !title.trim() ? `a ${c.titleLabel.toLowerCase()}` : !description.trim() ? "a description" : !date || !time ? "a date and time" : null;

  const submit = async () => {
    if (!v.validateAll({ title, description }) || !date || !time) return;
    setSending(true);
    try {
      await mockRequest();
      amcActions.addRequest({ id: amcId("req"), instanceId, kind, title: title.trim(), description: description.trim(), contactAt: new Date(`${date}T${time}`).toISOString(), status: "INITIATED", createdAt: new Date().toISOString() });
      toast.success("Request sent to the Anarix team", { description: `We'll reach out around ${format(new Date(`${date}T${time}`), "MMM d, HH:mm")}.` });
      setTitle("");
      setDescription("");
      v.clear();
      onSent();
    } catch {
      toast.error("Request wasn't sent", { description: "Your details are still here — try again." });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-5 py-4">
        <h2 className="text-sm font-semibold text-foreground">{c.heading}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{c.sub}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Email: <a className="font-medium text-foreground hover:underline" href="mailto:tech@anarix.ai">tech@anarix.ai</a>
        </p>
      </header>
      <div className="max-w-xl space-y-4 px-5 py-5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Send request</h3>
        <Field label={c.titleLabel} error={v.error("title")}>
          <Input id="amc-req-title" placeholder={c.titlePlaceholder} value={title} onChange={(e) => setTitle(e.target.value)} {...v.bind("title", title)} />
        </Field>
        <Field label="Description" error={v.error("description")}>
          <Textarea
            id="amc-req-description"
            placeholder="Some description about the request you're looking for…"
            rows={5}
            className="resize-none"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={v.bind("description", description).onBlur}
            onInput={v.bind("description", description).onInput}
          />
        </Field>
        <div className="space-y-1">
          <p className="text-xs font-medium text-foreground">Your available date and time</p>
          <div className="flex gap-3">
            <DateField value={date} onChange={setDate} disabledDays={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }} className="flex-1" aria-label="Available date" />
            <Input type="time" value={time} min={minTime} onChange={(e) => setTime(e.target.value)} className="h-8 flex-1" aria-label="Available time" />
          </div>
        </div>
        <div className="flex items-center gap-3 pt-1">
          <Button size="xs" loading={sending} onClick={submit} disabled={!!missing} aria-describedby={missing ? "amc-req-why" : undefined}>
            Submit
          </Button>
          <DisabledReason id="amc-req-why" reason={missing ? `Add ${missing} to send` : null} />
        </div>
      </div>
    </section>
  );
}
