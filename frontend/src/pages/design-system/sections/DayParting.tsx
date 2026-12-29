import type { ReactNode } from "react";
import { JobDetailDialog } from "@/components/dayparting/JobDetailDialog";
import { Group, Specimen, type Step } from "@/components/design-system/Specimen";
import { noop } from "@/components/design-system/samples";
import { schedules } from "@/data/mockDayParting";
import { jobsForSchedule, type JobStatus } from "@/data/mockDaypartingJobs";
import HourlyData from "@/pages/dayparting/HourlyData";
import ScheduledJobs from "@/pages/dayparting/ScheduledJobs";
import ScheduleJobs from "@/pages/dayparting/ScheduleJobs";

const SCHEDULE = schedules.find((s) => s.id === "sched-2") ?? schedules[0];
const jobWith = (status: JobStatus) => jobsForSchedule(SCHEDULE).find((j) => j.status === status) ?? null;
const draft = schedules.find((s) => s.status === "draft");
const natural = (page: ReactNode) => <div data-table-natural>{page}</div>;

function Form({ name, note, at = "/dayparting?schedule=new", open }: { name: string; note?: string; at?: string; open?: Step | Step[] }) {
  return <Specimen wide name={name} note={note} at={at} open={open}><HourlyData /></Specimen>;
}

function Heatmap() {
  return (
    <Group title="Hourly heatmap" note="Create schedule sits in the card's bar and unfolds its form under the hours.">
      <Specimen wide name="Collapsed" at="/dayparting"><HourlyData /></Specimen>
      <Form name="Expanded · New schedule" note="The hours it covers are outlined above as you set them." />
      <Form name="Expanded · Weekly, time windows" at={`/dayparting?schedule=${SCHEDULE.id}`} open={["text=Weekly", "text=Time windows", "text=Add window"]} />
      <Specimen name="Page bar · Metric" surfaceOnly at="/dayparting" open="text=Metric"><HourlyData /></Specimen>
      <Specimen name="Page bar · Ad type" surfaceOnly at="/dayparting" open="text=Ad type"><HourlyData /></Specimen>
      <Specimen name="Page bar · Campaigns" surfaceOnly className="w-[420px]" at="/dayparting" open={{ focus: '[data-app-taskbar] input[type="search"]' }}><HourlyData /></Specimen>
      <Specimen name="An hour under the pointer" note="Its tooltip" surfaceOnly at="/dayparting" open={{ tip: "button.h-8.cursor-default" }}><HourlyData /></Specimen>
    </Group>
  );
}

function Jobs() {
  const at = "/dayparting/scheduled";
  const one = { at: `${at}/${SCHEDULE.id}`, params: { scheduleId: SCHEDULE.id } };
  return (
    <Group title="Scheduled Jobs" note="Three layers: every schedule, the jobs one of them ran, and what one job changed.">
      <Specimen wide name="1. Schedules" at={at}>{natural(<ScheduledJobs />)}</Specimen>
      <Specimen wide name="1. Schedules · Editing" at={at} open={["text=Edit", '[aria-label^="Tick "]:not([aria-label*="every"])']}>{natural(<ScheduledJobs />)}</Specimen>
      <Specimen wide name="2. Jobs of one schedule" {...one}>{natural(<ScheduleJobs />)}</Specimen>
      <Specimen name="Page bar · Status" surfaceOnly {...one} open="text=Status"><ScheduleJobs /></Specimen>
      <Specimen name="Page bar · Group by" surfaceOnly {...one} open="text=Group by"><ScheduleJobs /></Specimen>
      {draft && <Specimen wide name="2. Jobs of one schedule · None yet" at={`${at}/${draft.id}`} params={{ scheduleId: draft.id }}><ScheduleJobs /></Specimen>}
      {(["success", "partial", "failed"] as const).map((s) => {
        const job = jobWith(s);
        if (!job) return null;
        return (
          <Specimen key={s} name={`3. A job · ${s === "success" ? "Successful, keywords" : s === "partial" ? "Partial, targets" : "Failed"}`} className="w-[1100px]" at={at} open={s === "partial" ? "text=Targets" : undefined}>
            <JobDetailDialog job={job} schedule={SCHEDULE} onOpenChange={noop} />
          </Specimen>
        );
      })}
    </Group>
  );
}

export default function DayParting() {
  return (
    <>
      <Heatmap />
      <Jobs />
    </>
  );
}
