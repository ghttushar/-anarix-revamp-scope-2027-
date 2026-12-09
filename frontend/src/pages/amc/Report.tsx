import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TablePagination } from "@/components/tables/TablePagination";
import { AmcPage } from "@/components/amc/AmcPage";
import { SectionBar } from "@/components/bars";
import { ChartCard } from "@/components/charts/ChartCard";
import { AXIS, CURSOR_BAND, ChartTooltip, GRID, VALUE_AXIS, barSeries, compactNumber } from "@/components/charts/theme";
import { EmptyState } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AskAanButton, useAan, useAanResponder } from "@/components/aan";
import { SERIES_COLORS } from "@/lib/constants/metrics";
import { amcQueryDefs } from "@/data/mockAMC";
import { useAmc } from "@/lib/amc/store";
import { amcDateRange, amcIsDone } from "@/lib/amc/format";

interface ReportShape {
  dimension: string;
  metric: string;
  rate: string;
  rows: { label: string; value: number; rate: number }[];
}

/** The results each query returns (the old app embedded a Power BI report filtered to the run). */
const REPORTS: Record<string, ReportShape> = {
  anarix_path_to_conversion_v3: {
    dimension: "Path", metric: "Purchasing shoppers", rate: "Conversion rate",
    rows: [
      { label: "SB → SP", value: 18420, rate: 9.8 }, { label: "DSP → SP", value: 12960, rate: 7.2 }, { label: "SD → SP", value: 9340, rate: 5.1 },
      { label: "DSP → SB → SP", value: 6120, rate: 8.4 }, { label: "SP", value: 31880, rate: 3.1 }, { label: "SB", value: 7450, rate: 4.6 },
    ],
  },
  anarix_new_to_brand_v2: {
    dimension: "Campaign", metric: "New-to-brand orders", rate: "New-to-brand share",
    rows: [
      { label: "SB | Brand Video | Blender", value: 4210, rate: 72 }, { label: "SB | Headline | Kitchen", value: 3870, rate: 68 }, { label: "SP | Generic Keywords", value: 2960, rate: 44 },
      { label: "SP | Blender | Exact", value: 2140, rate: 31 }, { label: "SP | Catch All Brand", value: 1720, rate: 29 },
    ],
  },
  anarix_sa_dsp_overlap_v1: {
    dimension: "Exposure", metric: "Reached shoppers", rate: "Conversion rate",
    rows: [{ label: "Sponsored Ads only", value: 412000, rate: 2.9 }, { label: "DSP only", value: 268000, rate: 0.8 }, { label: "Both", value: 112000, rate: 6.4 }],
  },
  anarix_frequency_distribution_v1: {
    dimension: "Impressions per shopper", metric: "Shoppers", rate: "Conversion rate",
    rows: [
      { label: "1", value: 182000, rate: 0.9 }, { label: "2", value: 96000, rate: 1.7 }, { label: "3–4", value: 71000, rate: 2.8 },
      { label: "5–6", value: 38000, rate: 4.1 }, { label: "7–10", value: 21000, rate: 3.9 }, { label: "11+", value: 9000, rate: 2.2 },
    ],
  },
  anarix_geo_performance_v1: {
    dimension: "State", metric: "Purchases", rate: "Conversion rate",
    rows: [
      { label: "California", value: 5210, rate: 3.4 }, { label: "Texas", value: 4120, rate: 3.1 }, { label: "New York", value: 3380, rate: 3.6 },
      { label: "Florida", value: 2950, rate: 2.9 }, { label: "Illinois", value: 1640, rate: 2.1 }, { label: "Ohio", value: 1210, rate: 1.9 },
    ],
  },
  anarix_custom_repeat_buyers_v1: {
    dimension: "ASIN", metric: "Repeat buyers", rate: "Repeat rate",
    rows: [{ label: "B0C1REFILL01", value: 2840, rate: 34 }, { label: "B0C1BLEND02", value: 1210, rate: 12 }, { label: "B0C1JARSET3", value: 960, rate: 18 }, { label: "B0C1LIDS004", value: 420, rate: 9 }],
  },
};

/** AMC › Executed Queries › a run's report: the results chart and table, and Aan for the query's built-in questions. */
export default function AMCReport() {
  const { executionId = "" } = useParams();
  const navigate = useNavigate();
  const amc = useAmc();
  const [rPage, setRPage] = useState(1);
  const [rSize, setRSize] = useState(10);
  const { openAan } = useAan();
  const exec = amc.executions.find((e) => e.executionId === executionId);
  const query = exec ? amcQueryDefs.find((q) => q.workflowId === exec.workflowId) : undefined;
  const report = exec ? REPORTS[exec.workflowId] : undefined;
  const prompts = query?.prompts ?? [];

  // Aan answers the query's built-in questions about this run (the old GPT chat); anything else gets a pointer back.
  useAanResponder(
    prompts.length
      ? (text: string) => {
          const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
          const hit = prompts.find((p) => norm(p.title) === norm(text));
          return hit
            ? hit.answer
            : `I can answer these about this run: ${prompts.map((p) => `"${p.title}"`).join(" · ")}`;
        }
      : null,
    [executionId],
  );

  const crumbs = [{ label: "Executed Queries", href: "/amc/executed" }, { label: exec?.executionName ?? "Report" }];
  if (!exec || !report || !amcIsDone(exec.status)) {
    return (
      <AmcPage breadcrumbs={crumbs}>
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            kind={exec ? "empty" : "error"}
            title={exec ? "This report isn't ready" : "This run isn't on this instance"}
            tip={exec ? "The report opens once the run has succeeded." : "Pick a run from Executed Queries."}
            action={{ label: "Back to executed queries", onClick: () => navigate("/amc/executed") }}
          />
        </div>
      </AmcPage>
    );
  }

  const range = amcDateRange(exec.timeWindowStart, exec.timeWindowEnd);
  const isPct = report.rate.includes("share") || report.rate.includes("rate");
  const askAan = () =>
    openAan({
      context: { page: "AMC report", detail: exec.executionName, dateRange: range },
      welcome: `I've read the results of ${exec.executionName} (${query?.title}). Ask me one of these:\n\n${prompts.map((p) => `• ${p.title}`).join("\n")}\n\nAnswers are generated by AI, not by Anarix experts.`,
    });

  return (
    <AmcPage breadcrumbs={crumbs}>
      <SectionBar title={query?.title ?? exec.workflowId} context={`Date range: ${range}`}>
        {prompts.length > 0 && <AskAanButton onClick={askAan} />}
      </SectionBar>

      <ChartCard title={report.metric} context={`by ${report.dimension.toLowerCase()}`} height="md">
        {({ height }) => (
          <ResponsiveContainer width="100%" height={height}>
            <BarChart data={report.rows} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis {...AXIS} dataKey="label" interval={0} />
              <YAxis {...VALUE_AXIS} tickFormatter={compactNumber} />
              <Tooltip cursor={CURSOR_BAND} content={<ChartTooltip nameOf={() => report.metric} valueOf={(_, v) => v.toLocaleString()} />} />
              <Bar dataKey="value" name={report.metric} {...barSeries(SERIES_COLORS[0])} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <div data-table-frame className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead>{report.dimension}</TableHead>
              <TableHead className="text-right">{report.metric}</TableHead>
              <TableHead className="text-right">{report.rate}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.rows.slice((rPage - 1) * rSize, rPage * rSize).map((r) => (
              <TableRow key={r.label} className="hover:bg-hover">
                <TableCell className="font-medium text-foreground">{r.label}</TableCell>
                <TableCell className="text-right tabular-nums">{r.value.toLocaleString()}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{isPct ? `${r.rate}%` : r.rate}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination page={rPage} pageSize={rSize} totalItems={report.rows.length} onPageChange={setRPage} onPageSizeChange={setRSize} />
      </div>
    </AmcPage>
  );
}
