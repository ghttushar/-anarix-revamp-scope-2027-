import { linearOf, type RGB } from "./colour";
import type { Vision } from "./matrices";
import { simulate } from "./simulate";

/* How far apart two colours look: OKLab distance × 100. A design guideline, not a WCAG rule (WCAG sets no such number). */

export type Lab = [number, number, number];

export function oklab(c: RGB): Lab {
  const [r, g, b] = linearOf(c);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLCh back to linear RGB; may fall outside sRGB (see inGamut). */
export function oklchToLinear(L: number, C: number, h: number): RGB {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
export const inGamut = (lin: RGB) => lin.every((v) => v >= -0.0005 && v <= 1.0005);

export function oklch(c: RGB): { L: number; C: number; h: number } {
  const [L, a, b] = oklab(c);
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** Under this, two marks are hard to tell apart; people need a label, shape or pattern. */
export const DISTINCT = 8;
/** Under this they look the same. */
export const SAME = 4;

export function distance(a: RGB, b: RGB, vision: Vision = "normal"): number {
  const x = oklab(simulate(a, vision));
  const y = oklab(simulate(b, vision));
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
