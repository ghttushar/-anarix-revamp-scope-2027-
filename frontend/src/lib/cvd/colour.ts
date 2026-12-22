/** Colour values: parsing what CSS gives back, and the HEX / RGB / HSL forms shown to people. Channels are sRGB 0–1. */
export type RGB = [number, number, number];
export type RGBA = [number, number, number, number];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const clampRgb = (c: RGB): RGB => [clamp01(c[0]), clamp01(c[1]), clamp01(c[2])];

export const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const linearOf = (c: RGB): RGB => [toLinear(c[0]), toLinear(c[1]), toLinear(c[2])];
export const gammaOf = (c: RGB): RGB => [toGamma(clamp01(c[0])), toGamma(clamp01(c[1])), toGamma(clamp01(c[2]))];

export function hslToRgb(h: number, s: number, l: number): RGB {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (d < 1e-6) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

const num = (s: string) => (s.endsWith("%") ? parseFloat(s) / 100 : parseFloat(s));

/** A computed CSS colour, a hex, or a bare token triplet ("229.9 65.3% 57.1%"). Null when it isn't a plain colour. */
export function parseColour(input: string): RGBA | null {
  const v = input.trim().toLowerCase();
  if (!v || v === "none" || v.startsWith("url(")) return null;
  if (v === "transparent") return [0, 0, 0, 0];
  if (v[0] === "#") {
    const h = v.slice(1);
    const full = h.length <= 4 ? [...h].map((c) => c + c).join("") : h;
    if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/.test(full)) return null;
    const at = (i: number) => parseInt(full.slice(i, i + 2), 16) / 255;
    return [at(0), at(2), at(4), full.length === 8 ? at(6) : 1];
  }
  const triplet = v.match(/^([\d.]+)(?:deg)?[ ,]+([\d.]+)%[ ,]+([\d.]+)%$/);
  if (triplet) return [...hslToRgb(+triplet[1], +triplet[2] / 100, +triplet[3] / 100), 1];
  const fn = v.match(/^([a-z]+)\((.*)\)$/);
  if (!fn) return null;
  const parts = fn[2].split(/[\s,/]+/).filter(Boolean);
  if (fn[1] === "rgb" || fn[1] === "rgba") {
    const [r, g, b, a] = parts;
    const c = (x: string) => (x.endsWith("%") ? num(x) : parseFloat(x) / 255);
    return [c(r), c(g), c(b), a === undefined ? 1 : num(a)];
  }
  if (fn[1] === "hsl" || fn[1] === "hsla") {
    return [...hslToRgb(parseFloat(parts[0]), num(parts[1]), num(parts[2])), parts[3] === undefined ? 1 : num(parts[3])];
  }
  if (fn[1] === "color" && parts[0] === "srgb") {
    return [clamp01(num(parts[1])), clamp01(num(parts[2])), clamp01(num(parts[3])), parts[4] === undefined ? 1 : num(parts[4])];
  }
  return null;
}

/** `top` painted over an opaque `under`. */
export const over = (top: RGBA, under: RGB): RGB => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])) as RGB;

const byte = (v: number) => Math.round(clamp01(v) * 255);
export const toHex = (c: RGB) => "#" + c.map((v) => byte(v).toString(16).padStart(2, "0")).join("").toUpperCase();
/** What a screen can really show: rounded to 8 bits a channel, so a printed value measures the same as the maths. */
export const quantise = (c: RGB): RGB => c.map((v) => byte(v) / 255) as RGB;
const r1 = (v: number) => Math.round(v * 10) / 10;
export const hslTriplet = (c: RGB) => {
  const [h, s, l] = rgbToHsl(c);
  return `${r1(h)} ${r1(s * 100)}% ${r1(l * 100)}%`;
};

export const formats = (c: RGB) => ({
  HEX: toHex(c),
  RGB: `rgb(${c.map(byte).join(", ")})`,
  HSL: `hsl(${hslTriplet(c).split(" ").join(", ")})`,
});
