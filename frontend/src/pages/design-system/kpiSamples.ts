import type { ComponentProps } from "react";
import type { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";

type Strip = ComponentProps<typeof InlineKPIStrip>;
export const KPIS: Strip["items"] = [
  { label: "Ad Spend", value: 24680, previousValue: 23110, format: "currency" },
  { label: "Ad Sales", value: 111570, previousValue: 103680, format: "currency" },
  { label: "ROAS", value: 4.52, previousValue: 4.49, format: "decimal" },
  { label: "Impressions", value: 1245320, previousValue: 1310400, format: "number" },
  { label: "CTR", value: 1.48, previousValue: 1.48, format: "percentage" },
];
export const METRICS: Strip["availableMetrics"] = [
  ...KPIS.map((k) => ({ key: k.label, label: k.label, format: k.format, value: k.value })),
  { key: "Clicks", label: "Clicks", format: "number", value: 18432 },
  { key: "Ad Orders", label: "Ad Orders", format: "number", value: 1104 },
  { key: "ACOS", label: "ACOS", format: "percentage", value: 22.12 },
  { key: "CPC", label: "CPC", format: "currency", value: 0.46 },
];
