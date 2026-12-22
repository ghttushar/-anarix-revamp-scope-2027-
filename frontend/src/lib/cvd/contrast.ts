import { linearOf, type RGB } from "./colour";

/* WCAG 2.2: relative luminance, contrast ratio, and the ratio each kind of content needs. */

export type Level = "AA" | "AAA";
/** text: normal size · large: 24px, or 18.66px bold (18pt / 14pt bold) · graphic: icons, controls, chart marks (1.4.11). */
export type Content = "text" | "large" | "graphic";

export function luminance(c: RGB): number {
  const [r, g, b] = linearOf(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: RGB, b: RGB): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Non-text contrast has no AAA level in WCAG, so it stays at 3:1. */
export function required(content: Content, level: Level): number {
  if (content === "graphic") return 3;
  if (content === "large") return level === "AA" ? 3 : 4.5;
  return level === "AA" ? 4.5 : 7;
}

export const isLargeText = (px: number, weight: number) => px >= 24 || (px >= 18.66 && weight >= 700);

/** Rounded down, so 4.499 never reads as a passing "4.50". */
export const ratioText = (r: number) => `${(Math.floor(r * 100) / 100).toFixed(2)}:1`;
