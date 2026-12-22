import { createContext, useContext } from "react";
import { useSeriesCues, type SeriesCue } from "@/components/charts/cues";

/** The series of the nearest chart card, in legend order, so a tooltip row can show the same marker as its legend entry. */
export interface CardSeries {
  keys: string[];
  bar: boolean;
  markerOnly?: boolean;
}
export const CardSeriesContext = createContext<CardSeries | null>(null);

/** Whether a series' dataKey belongs to a legend key: "gmv", "prev_gmv", "gmv_previous", "gmv_impact", "brands.gmv". */
export const belongsTo = (dataKey: string, key: string) => dataKey === key || dataKey === `prev_${key}` || dataKey.startsWith(`${key}_`) || dataKey.endsWith(`.${key}`);

export function useSeriesCueOf(): (dataKey: string) => { cue: SeriesCue; bar: boolean } | undefined {
  const card = useContext(CardSeriesContext);
  const cueAt = useSeriesCues(card?.markerOnly);
  return (dataKey) => {
    const cue = card ? cueAt(card.keys.findIndex((k) => belongsTo(dataKey, k))) : undefined;
    return cue && { cue, bar: card!.bar && !dataKey.startsWith("prev_") };
  };
}
