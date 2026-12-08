import { usePersistentState } from "@/hooks/usePersistentState";
import type { BarFilter } from "@/components/layout/AppTaskbar";
import {
  FREQUENCY_OPTIONS,
  MI_FREQUENCY_OPTIONS,
  OWN_BRANDS,
  POSITION_OPTIONS,
  SOV_KEYWORDS,
  type SovFrequency,
  type SovPosition,
} from "@/data/mockBI";

/**
 * The page-bar settings shared by the Business Intelligence pages (keyword, position, frequency, your brand). They
 * persist, so Brand SOV and a brand's page read the same keyword, as in the old app.
 */
export function useSovSettings() {
  const [keyword, setKeyword] = usePersistentState<string>("bi:sov:keyword", SOV_KEYWORDS[0]);
  const [keywords, setKeywords] = usePersistentState<string[]>("bi:sov:keywords", SOV_KEYWORDS.slice(0, 3));
  const [position, setPosition] = usePersistentState<SovPosition>("bi:sov:position", "all");
  const [frequency, setFrequency] = usePersistentState<SovFrequency>("bi:sov:frequency", "hourly");
  const [brand, setBrand] = usePersistentState<string>("bi:sov:brand", OWN_BRANDS[0]);

  /** Keyword / Product SOV have no hourly view: fall back to daily there. */
  const miFrequency: SovFrequency = frequency === "hourly" ? "daily" : frequency;

  const keywordFilter: BarFilter = {
    key: "keyword",
    label: "Keyword",
    value: keyword,
    onChange: setKeyword,
    options: SOV_KEYWORDS.map((k) => ({ value: k, label: k })),
    heading: "Tracked keywords",
    menuWidth: 260,
  };
  const keywordsFilter: BarFilter = {
    key: "keywords",
    label: "Keywords",
    multiple: true,
    min: 1,
    value: keywords,
    onChange: setKeywords,
    options: SOV_KEYWORDS.map((k) => ({ value: k, label: k })),
    heading: "Tracked keywords",
    menuWidth: 260,
  };
  const positionFilter: BarFilter = { key: "position", label: "Position", value: position, onChange: (v) => setPosition(v as SovPosition), options: POSITION_OPTIONS };
  const frequencyFilter: BarFilter = { key: "frequency", label: "Frequency", value: frequency, onChange: (v) => setFrequency(v as SovFrequency), options: FREQUENCY_OPTIONS };
  const miFrequencyFilter: BarFilter = { key: "frequency", label: "Frequency", value: miFrequency, onChange: (v) => setFrequency(v as SovFrequency), options: MI_FREQUENCY_OPTIONS };
  const brandFilter: BarFilter = {
    key: "brand",
    label: "Brand",
    value: brand,
    onChange: setBrand,
    options: OWN_BRANDS.map((b) => ({ value: b, label: b })),
    heading: "Your brand names",
  };

  return {
    keyword, keywords, position, frequency, miFrequency, brand,
    setKeyword, setKeywords,
    filters: { keyword: keywordFilter, keywords: keywordsFilter, position: positionFilter, frequency: frequencyFilter, miFrequency: miFrequencyFilter, brand: brandFilter },
  };
}

export const frequencyLabel = (f: SovFrequency) => FREQUENCY_OPTIONS.find((o) => o.value === f)?.label ?? f;
