import { describe, expect, it } from "vitest";
import { formats, parseColour, type RGB } from "@/lib/cvd/colour";
import { contrast, isLargeText, ratioText, required } from "@/lib/cvd/contrast";
import { DISTINCT, distance } from "@/lib/cvd/distance";
import { BRETTEL_TRITAN, MACHADO_DEUTAN, MACHADO_PROTAN, PROFILES, VISIONS } from "@/lib/cvd/matrices";
import { simulate } from "@/lib/cvd/simulate";

const rgb = (s: string) => parseColour(s)!.slice(0, 3) as RGB;

describe("WCAG contrast", () => {
  it("matches known values", () => {
    expect(contrast(rgb("#000"), rgb("#fff"))).toBeCloseTo(21, 5);
    expect(contrast(rgb("#777777"), rgb("#ffffff"))).toBeCloseTo(4.48, 2);
    expect(contrast(rgb("#767676"), rgb("#ffffff"))).toBeGreaterThanOrEqual(4.5);
  });
  it("never rounds a fail up to a pass", () => expect(ratioText(4.4999)).toBe("4.49:1"));
  it("needs the right ratio per kind and level", () => {
    expect([required("text", "AA"), required("large", "AA"), required("graphic", "AA")]).toEqual([4.5, 3, 3]);
    expect([required("text", "AAA"), required("large", "AAA")]).toEqual([7, 4.5]);
    expect(isLargeText(24, 400)).toBe(true);
    expect(isLargeText(19, 700)).toBe(true);
    expect(isLargeText(19, 600)).toBe(false);
  });
});

describe("simulation", () => {
  it("offers exactly three profiles", () => expect(PROFILES.map((p) => p.label)).toEqual(["Protanopia", "Deuteranopia", "Tritanopia"]));
  it("keeps every matrix's white and greys neutral", () => {
    for (const m of [MACHADO_PROTAN, MACHADO_DEUTAN, BRETTEL_TRITAN.plane1, BRETTEL_TRITAN.plane2])
      for (const i of [0, 3, 6]) expect(m[i] + m[i + 1] + m[i + 2]).toBeCloseTo(1, 4);
    for (const v of VISIONS)
      for (const g of [0, 0.2, 0.5, 0.8, 1]) simulate([g, g, g], v).forEach((c) => expect(c).toBeCloseTo(g, 3));
  });
  it("uses the right Brettel plane on each side of the switch", () => {
    // pure red is on the first plane, pure blue on the second: each output's first channel is that plane's own number
    expect(BRETTEL_TRITAN.normal[0]).toBeGreaterThan(0);
    expect(BRETTEL_TRITAN.normal[2]).toBeLessThan(0);
    const [, g] = simulate([1, 0, 0], "tritan");
    expect(g).toBeCloseTo(0, 5); // plane 1 gives −0.012 (clipped); plane 2 would give 0.0615
    expect(simulate([0, 0, 1], "tritan")[1]).toBeCloseTo(1.055 * 0.1232 ** (1 / 2.4) - 0.055, 4);
  });
  it("brings red and green together for red- and green-blind, not blue-blind", () => {
    const [r, g] = [rgb("#CF2F35"), rgb("#14874D")];
    expect(distance(r, g, "deutan")).toBeLessThan(DISTINCT);
    expect(distance(r, g, "normal")).toBeGreaterThan(25);
    expect(distance(r, g, "tritan")).toBeGreaterThan(20);
  });
});

describe("colour values", () => {
  it("reads what CSS gives back", () => {
    expect(parseColour("rgba(255, 0, 0, 0.5)")).toEqual([1, 0, 0, 0.5]);
    expect(parseColour("rgb(255 0 0 / 50%)")).toEqual([1, 0, 0, 0.5]);
    expect(parseColour("color(srgb 0.5 0.25 1 / 0.2)")).toEqual([0.5, 0.25, 1, 0.2]);
    expect(parseColour("0 0% 100%")).toEqual([1, 1, 1, 1]);
    expect(parseColour("url(#x)")).toBeNull();
  });
  it("gives HEX, RGB and HSL", () => expect(formats(rgb("#4A62D9"))).toEqual({ HEX: "#4A62D9", RGB: "rgb(74, 98, 217)", HSL: "hsl(229.9, 65.3%, 57.1%)" }));
});
