import { DateComparePicker } from "@/components/kit/DateComparePicker";
import { DateMultiPicker, DateOpenRangePicker, DatePicker, DateRangePicker } from "@/components/kit/DatePicker";
import { Group, Live, Specimen, StateRow } from "@/components/design-system/Specimen";
import { day, noop, PREVIOUS, RANGE } from "@/components/design-system/samples";
import { Calendar } from "@/components/ui/calendar";

const chip = () => <Live value={RANGE}>{(v, set) => <DateRangePicker value={v} onChange={set} />}</Live>;
const field = (value?: Date, disabled = false) => <Live value={value}>{(v, set) => <DatePicker value={v} onChange={set} clearable disabled={disabled} className="w-44" />}</Live>;

/** A month with every kind of day on it, named by where to look. */
function Days() {
  return (
    <Group title="Days" note="Every state a day can be in.">
      <Specimen
        name="One day"
        note="18 is selected, 9 is under the pointer, 23 has the focus. Before the 5th is disabled. Today has a thin ring."
      >
        <div className="rounded-md border border-border bg-popover">
          <Calendar mode="single" selected={day(12, 18)} defaultMonth={day(12, 1)} disabled={{ before: day(12, 5) }} modifiers={{ hovered: day(12, 9), focused: day(12, 23) }} modifiersClassNames={{ hovered: "is-hover", focused: "is-focus" }} onSelect={noop} />
        </div>
      </Specimen>
      <Specimen name="Range" note="8 to 17: both ends filled, the days between tinted. 12 is under the pointer.">
        <div className="rounded-md border border-border bg-popover">
          <Calendar mode="range" selected={{ from: day(12, 8), to: day(12, 17) }} defaultMonth={day(12, 1)} modifiers={{ hovered: day(12, 12) }} modifiersClassNames={{ hovered: "is-hover" }} onSelect={noop} />
        </div>
      </Specimen>
      <Specimen name="Several days">
        <div className="rounded-md border border-border bg-popover">
          <Calendar mode="multiple" selected={[day(12, 4), day(12, 11), day(12, 24), day(12, 25)]} defaultMonth={day(12, 1)} onSelect={noop} />
        </div>
      </Specimen>
    </Group>
  );
}

export default function Dates() {
  return (
    <>
      <Group title="Date range" note="The page bar's date chip, with quick ranges on the left.">
        <StateRow
          name="Chip"
          states={[
            { state: "Rest", node: chip() },
            { state: "Hover", open: { hover: "button" }, node: chip() },
            { state: "Open, with a custom option", open: "button", node: <Live value={RANGE}>{(v, set) => <DateRangePicker custom value={v} onChange={set} />}</Live> },
            { state: "Read only", node: <DateRangePicker readOnly value={RANGE} onChange={noop} /> },
          ]}
        />
        <StateRow
          name="Field, without quick ranges"
          states={[
            { state: "Rest", node: <Live value={RANGE}>{(v, set) => <DateRangePicker variant="field" presets={false} value={v} onChange={set} className="w-52" />}</Live> },
            { state: "Open, over the longest range allowed", open: "button", node: <DateRangePicker variant="field" presets={false} maxDays={7} hint="Pick up to 7 days." value={RANGE} onChange={noop} className="w-52" /> },
          ]}
        />
      </Group>
      <Group title="Comparing two periods" note="One chip holds both ranges; its menu edits either one.">
        <Specimen name="Comparison chip · Open" open="button"><Live value={{ current: RANGE, previous: PREVIOUS }}>{(v, set) => <DateComparePicker value={v} onChange={set} />}</Live></Specimen>
      </Group>
      <Group title="One date">
        <StateRow
          name="Field"
          states={[
            { state: "Empty", node: field() },
            { state: "Hover", open: { hover: "button" }, node: field() },
            { state: "Open", open: "button", node: field(day(12, 18)) },
            { state: "Disabled", node: field(day(12, 18), true) },
          ]}
        />
        <StateRow
          name="Chip"
          states={[
            { state: "Empty", node: <DatePicker variant="chip" value={undefined} onChange={noop} placeholder="Date" /> },
            { state: "Picked", node: <DatePicker variant="chip" value={day(12, 18)} onChange={noop} placeholder="Date" /> },
          ]}
        />
      </Group>
      <Group title="Open ended and several dates">
        <Specimen name="Range with no end · Open" open="button"><Live value={{ from: day(12, 14) } as { from?: Date; to?: Date } | undefined}>{(v, set) => <DateOpenRangePicker value={v} onChange={set} className="w-60" />}</Live></Specimen>
        <Specimen name="Several dates · Open" note="Days an automation skips" open="button"><Live value={[day(12, 24), day(12, 25), day(12, 31)]}>{(v, set) => <DateMultiPicker value={v} onChange={set} defaultMonth={day(12, 1)} countLabel={(n) => `${n} dates excluded`} className="w-52" />}</Live></Specimen>
      </Group>
      <Days />
    </>
  );
}
