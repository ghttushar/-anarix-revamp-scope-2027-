/** A spring as a CSS `linear()` curve plus the time it takes to settle, so a demo runs on the app's own physics. */
export function springCurve({ stiffness, damping, mass = 1 }: { stiffness: number; damping: number; mass?: number }) {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const at = (t: number) => {
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
    }
    if (zeta === 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    const s = w0 * Math.sqrt(zeta * zeta - 1);
    const a = -zeta * w0 + s;
    const b = -zeta * w0 - s;
    return 1 - (b * Math.exp(a * t) - a * Math.exp(b * t)) / (b - a);
  };
  // settled: the last moment it is more than 0.5% away from the end
  let end = 0;
  for (let t = 0; t < 4; t += 1 / 240) if (Math.abs(1 - at(t)) > 0.005) end = t;
  const steps = 40;
  const points = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : Number(at((i / steps) * end).toFixed(4))));
  return { duration: Math.round(end * 1000), easing: `linear(${points.join(", ")})` };
}
