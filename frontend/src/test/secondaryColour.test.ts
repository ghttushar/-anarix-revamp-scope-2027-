import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SECONDARY_OPTIONS, readHex, readableTint, secondaryContrast, secondaryCss, secondaryTokens } from "@/lib/secondaryColour";

describe("secondary colour", () => {
  it("reads hex codes the way people type them", () => {
    expect(readHex(" abc ")).toBe("#AABBCC");
    expect(readHex("#e7ebfa")).toBe("#E7EBFA");
    for (const bad of ["", "#", "#12", "#12345", "blue", "#12345G"]) expect(readHex(bad)).toBeNull();
  });
  it("matches the app's own colours in index.css, light and dark", () => {
    const css = readFileSync(path.resolve(__dirname, "../index.css"), "utf8");
    const { light, dark } = secondaryTokens(SECONDARY_OPTIONS[0].hex);
    const all = (scope: string, name: string) => [...scope.matchAll(new RegExp(`--${name}: ([^;]+);`, "g"))].map((m) => m[1]);
    const root = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
    const night = css.slice(css.lastIndexOf("--background: 240 12% 8%;"));
    const names = { selected: "fill", hover: "hover", "sidebar-accent": "hover", "secondary-line": "line" } as const;
    for (const [name, key] of Object.entries(names)) {
      expect(all(root, name)[0], `light ${name}`).toBe(light[key]);
      expect(all(night, name)[0], `dark ${name}`).toBe(dark[key]);
    }
    for (const name of ["muted", "table-head", "field", "track", "tint", "primary-tint"]) expect(all(root, name)[0], `light ${name}`).toBe(light.fill);
    for (const name of ["table-head", "field", "track"]) expect(all(night, name)[0], `dark ${name}`).toBe(dark.quiet);
    for (const name of ["tint", "primary-tint"]) expect(all(night, name)[0], `dark ${name}`).toBe(dark.tint);
    expect(all(css, "wash")).toEqual([`${light.line} / 0.35`, `${dark.line} / 0.45`]);
  });
  it("works out the designed hover from the designed colour", () => {
    const { light } = secondaryTokens("#E7EBFA");
    const [h, , l] = light.hover.split(" ").map(parseFloat);
    expect(Math.abs(h - 228)).toBeLessThan(2);
    expect(Math.abs(l - 97.3)).toBeLessThan(0.4);
  });
  it("offers ten relatives of the default, each readable under grey text", () => {
    expect(SECONDARY_OPTIONS).toHaveLength(11);
    for (const o of SECONDARY_OPTIONS) expect(secondaryContrast(o.hex), o.label).toBeGreaterThanOrEqual(4.5);
  });
  it("lightens an unreadable colour until it reads, and keeps greys and black valid", () => {
    expect(secondaryContrast(readableTint("#10B981"))).toBeGreaterThanOrEqual(4.5);
    for (const hex of ["#000000", "#FFFFFF", "#808080"]) expect(secondaryCss(hex)).not.toMatch(/NaN|undefined/);
  });
});
