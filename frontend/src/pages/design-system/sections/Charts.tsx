import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { Group, Specimen, type Step } from "@/components/design-system/Specimen";
import { mockChartData } from "@/data/mockCampaigns";
import type { ComponentProps } from "react";

const DATA = mockChartData.slice(-30);
const pick = (kind: string): Step[] => [{ wait: 200 }, "text=Line", { wait: 150 }, `text=${kind}`, { wait: 300 }];

function Chart(props: Partial<ComponentProps<typeof PerformanceChart>>) {
  return <PerformanceChart data={DATA} {...props} />;
}

export default function Charts() {
  return (
    <>
      <Group title="Chart card" note="One card for every chart: its title, settings as chips, the chart type, and Expand. The legend switches series on and off.">
        <Specimen name="Line · With its tooltip" className="w-[736px]" open={[{ wait: 900 }, { over: ".recharts-wrapper", x: 0.55, y: 0.4 }]}><Chart /></Specimen>
        <Specimen name="Bar" className="w-[736px]" open={pick("Bar")}><Chart /></Specimen>
        <Specimen name="Area" className="w-[736px]" open={pick("Area")}><Chart /></Specimen>
        <Specimen name="With impact" note="Dashed lines show the expected change" className="w-[736px]"><Chart showImpact onShowImpactChange={() => undefined} /></Specimen>
        <Specimen name="A series switched off" className="w-[736px]" open={[{ wait: 200 }, "[data-chart-legend] button:nth-child(2)"]}><Chart /></Specimen>
      </Group>
      <Group title="Chart menus">
        <Specimen name="Chart type" surfaceOnly open={[{ wait: 200 }, "text=Line"]}><Chart /></Specimen>
        <Specimen name="Expand tooltip" surfaceOnly tips open={{ wait: 100 }}><Chart /></Specimen>
        <Specimen wide name="Expand" note="Every chart opens in this popup" surfaceOnly open={[{ wait: 200 }, '[aria-label="Expand"]']}><Chart /></Specimen>
      </Group>
    </>
  );
}
