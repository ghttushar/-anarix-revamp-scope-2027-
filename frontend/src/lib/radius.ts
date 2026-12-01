/**
 * Nested corner radius (§3). Close together, the inner corner is concentric with the outer one (R − padding − border);
 * as they separate it holds at half the outer radius, then eases back to the inner component's own radius once the
 * gap reaches 2 × R. The 1.25R threshold and the linear blend are implementation choices.
 */
export function innerRadius(outer: number, padding: number, border = 0, own = outer) {
  const d = padding + border;
  const half = outer / 2;
  if (d <= outer / 2) return Math.max(0, outer - d);
  if (d <= outer * 1.25) return half;
  if (d < outer * 2) return half + (own - half) * ((d - outer * 1.25) / (outer * 0.75));
  return own;
}
