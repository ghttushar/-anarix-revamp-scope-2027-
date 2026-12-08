import { createContext, useContext, type ReactNode } from "react";

/**
 * How big a bar's controls are. Every bar (page bar, toolbar, chart bar) uses the default; compact (h-7, smaller
 * text) is for tight spots only.
 */
export type Density = "default" | "compact";

const DensityContext = createContext<Density>("default");

export function BarDensity({ value, children }: { value: Density; children: ReactNode }) {
  return <DensityContext.Provider value={value}>{children}</DensityContext.Provider>;
}

export const useBarDensity = () => useContext(DensityContext);
