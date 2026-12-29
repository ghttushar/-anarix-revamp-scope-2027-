/**
 * The design system page can be opened in either theme by its address (?theme=dark), so a Figma import doesn't depend
 * on anyone's saved setting. index.html applies the same rule before the first paint.
 */
export const DESIGN_SYSTEM_PATH = "/design-system";

export const onDesignSystemPage = () =>
  typeof window !== "undefined" && (window.location.pathname === DESIGN_SYSTEM_PATH || window.location.pathname.startsWith(`${DESIGN_SYSTEM_PATH}/`));

/** The theme this address asks for, or null to use the saved one. */
export function themeFromAddress(): "light" | "dark" | null {
  if (!onDesignSystemPage()) return null;
  const t = new URLSearchParams(window.location.search).get("theme");
  return t === "light" || t === "dark" ? t : null;
}
