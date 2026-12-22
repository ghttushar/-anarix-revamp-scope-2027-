import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseColour, quantise, type RGB } from "@/lib/cvd/colour";
import { DISTINCT, SAME } from "@/lib/cvd/distance";
import { checkContrast, checkVision, type Palette } from "@/lib/cvd/evaluate";
import type { Vision } from "@/lib/cvd/matrices";
import { CONTRAST_RULES, VISION_RULES } from "@/lib/cvd/pairs";
import { scaleQuery } from "@/lib/uiScale";

const css = (f: string) => readFileSync(path.resolve(__dirname, "..", f), "utf8");
const read = (block: string): Palette =>
  Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6}|[\d.]+ [\d.]+% [\d.]+%)/gi)].map((m) => [m[1], quantise(parseColour(m[2])!.slice(0, 3) as RGB)]));

const index = css("index.css");
const light = read(index.slice(index.indexOf("/* Light Mode"), index.indexOf("  .dark {")));
const darkAt = index.indexOf("/* ==== Dark mode: the earlier palette");
const base = { light, dark: { ...light, ...read(index.slice(darkAt, index.indexOf("\n}", darkAt))) } };

const modes = css("styles/colour-modes.css");
const block = (attrs: string, theme: "light" | "dark") => {
  const at = modes.indexOf(`html${attrs}${theme === "dark" ? ".dark" : ":not(.dark)"}, `);
  expect(at).toBeGreaterThan(-1);
  return read(modes.slice(at, modes.indexOf("\n}", at)));
};
const HIGH = '[data-contrast="high"]';
const vision = (mode: string) => `[data-colour-mode="${mode}"]`;

const THEMES = ["light", "dark"] as const;

describe.each(THEMES)("high contrast, %s", (theme) => {
  const p = { ...base[theme], ...block(HIGH, theme) };
  it("reaches 7:1 for text and 3:1 for outlines and marks", () =>
    expect(CONTRAST_RULES.map((r) => checkContrast(r, p, "AAA")).filter((r) => !r.pass).map((r) => `${r.rule.what} ${r.ratio.toFixed(2)}`)).toEqual([]));
  it("keeps every pair apart", () =>
    expect(VISION_RULES.filter((r) => r.area === "charts" || r.area === "status").filter((r) => checkVision(r, p).distances.normal < DISTINCT).map((r) => r.id)).toEqual([]));
});

describe.each(["protan", "deutan", "tritan"] as Vision[])("%s mode", (mode) => {
  it.each(THEMES)("keeps gains, losses, statuses and series apart, %s", (theme) => {
    const own = block(vision(mode), theme);
    const p = { ...base[theme], ...own };
    // row and cell fills are pale on purpose: the checkbox, or the figure in the cell, says which is which
    const close = VISION_RULES.filter((r) => (r.a in own || r.b in own) && r.area !== "tables");
    expect(close.length).toBeGreaterThan(15);
    expect(close.filter((r) => Math.min(checkVision(r, p).distances[mode], checkVision(r, p).distances.normal) < DISTINCT).map((r) => r.id)).toEqual([]);
  });
  it.each(THEMES)("stays readable, %s", (theme) => {
    const own = block(vision(mode), theme);
    const p = { ...base[theme], ...own };
    // field outlines stay as soft as Standard's; High contrast is the switch that makes them 3:1
    expect(CONTRAST_RULES.filter((r) => r.fg in own && r.what !== "Field outline").map((r) => checkContrast(r, p, "AA")).filter((r) => !r.pass).map((r) => `${r.rule.what} ${r.ratio.toFixed(2)}`)).toEqual([]);
  });
});

describe.each(["protan", "deutan", "tritan"] as Vision[])("%s mode with high contrast", (mode) => {
  const at = (theme: "light" | "dark") => {
    const own = block(HIGH + vision(mode), theme);
    expect(Object.keys(own).sort()).toEqual(Object.keys(block(vision(mode), theme)).sort());
    return { own, p: { ...base[theme], ...block(HIGH, theme), ...own } };
  };
  it.each(THEMES)("keeps gains, losses, statuses and series apart, %s", (theme) => {
    const { own, p } = at(theme);
    const least = (r: (typeof VISION_RULES)[number]) => (r.cue === "Text label" ? SAME : DISTINCT);
    const pairs = VISION_RULES.filter((r) => (r.a in own || r.b in own) && r.area !== "tables" && r.b !== "muted-foreground");
    expect(pairs.length).toBeGreaterThan(12);
    expect(pairs.filter((r) => Math.min(checkVision(r, p).distances[mode], checkVision(r, p).distances.normal) < least(r)).map((r) => r.id)).toEqual([]);
  });
  it.each(THEMES)("reaches 7:1 for text and 3:1 for marks, %s", (theme) => {
    const { p } = at(theme);
    const inRow = (bg: string) => bg === "selected" || bg === "hover";
    expect(CONTRAST_RULES.map((r) => checkContrast(r, p, inRow(r.bg) ? "AA" : "AAA")).filter((r) => !r.pass).map((r) => `${r.rule.what} ${r.ratio.toFixed(2)}`)).toEqual([]);
  });
});

describe.each(["protan", "deutan", "tritan"] as Vision[])("%s theme", (mode) => {
  const SURFACES = ["background", "card", "sidebar-background", "primary", "highlight"];
  const same = (a: RGB, b: RGB) => a.every((v, i) => v === b[i]);
  it.each(THEMES)("changes the page, cards, nav, buttons and accent, %s", (theme) => {
    for (const attrs of [vision(mode), HIGH + vision(mode)]) {
      const own = block(attrs, theme);
      expect(SURFACES.filter((t) => !(t in own) || same(own[t], base[theme][t]))).toEqual([]);
      for (const other of ["protan", "deutan", "tritan"].filter((m) => m !== mode)) expect(same(own.background, block(attrs.replace(mode, other), theme).background)).toBe(false);
      expect(Object.keys(own)).toEqual(expect.arrayContaining(["ann", "ann-light", "ann-deep", "logo-mark", "logo-gem", "logo-word"]));
    }
  });
});

describe("interface size", () => {
  it("moves breakpoints with the size, as the browser's zoom does", () => {
    expect(scaleQuery("(max-width: 760px)", 1.2)).toBe("(max-width: 912px)");
    expect(scaleQuery("(min-width: 1101px) and (max-width: 1280px)", 1.1)).toBe("(min-width: 1211.1px) and (max-width: 1408px)");
    expect(scaleQuery("(width >= 640px)", 0.8)).toBe("(width >= 512px)");
    expect(scaleQuery("(prefers-reduced-motion: reduce)", 1.3)).toBe("(prefers-reduced-motion: reduce)");
  });
});
