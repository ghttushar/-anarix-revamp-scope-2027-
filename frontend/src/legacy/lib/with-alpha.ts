/**
 * A colour at some opacity, for colours that may be theme tokens (`hsl(var(--primary))`) rather than hex — the old
 * "hex + two alpha digits" trick (`color + '1a'`) only works on hex. `aa` is the old two-digit hex alpha.
 */
export function withAlpha(color: string, aa: string): string {
  const pct = Math.round((parseInt(aa, 16) / 255) * 1000) / 10;
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}

/** The same colour as text: a colour mode lightens primary-coloured text in the dark (--primary-ink). */
export const asInk = (color: string) => color.replace('var(--primary)', 'var(--primary-ink, var(--primary))');
