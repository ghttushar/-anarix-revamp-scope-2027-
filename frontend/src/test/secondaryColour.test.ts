import { describe, expect, it } from "vitest";
import { SECONDARY_OPTIONS, readHex, readableTint, secondaryContrast, secondaryCss, secondaryTokens } from "@/lib/secondaryColour";

describe("secondary colour", () => {
  it("reads hex codes the way people type them", () => {
    expect(readHex(" abc ")).toBe("#AABBCC");
    expect(readHex("#e7ebfa")).toBe("#E7EBFA");
    for (const bad of ["", "#", "#12", "#12345", "blue", "#12345G"]) expect(readHex(bad)).toBeNull();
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
