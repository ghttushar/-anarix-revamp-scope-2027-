import type { RGB } from "./colour";
import { contrast, required, type Level } from "./contrast";
import { DISTINCT, SAME, distance } from "./distance";
import { VISIONS, type Profile, type Vision } from "./matrices";
import { CONTRAST_RULES, VISION_RULES, type ContrastRule, type VisionRule } from "./pairs";

/* Two separate questions, never blended into one score: can it be read (contrast), and can it be told apart (vision)? */

export type Palette = Record<string, RGB>;

export interface ContrastResult {
  rule: ContrastRule;
  ratio: number;
  need: number;
  pass: boolean;
}
export function checkContrast(rule: ContrastRule, p: Palette, level: Level): ContrastResult {
  const ratio = contrast(p[rule.fg], p[rule.bg]);
  const need = required(rule.content, level);
  return { rule, ratio, need, pass: ratio >= need };
}

/** clear · close: hard to tell apart · same: looks identical · everyone: close in normal vision too, so not a CVD loss. */
export type Verdict = "clear" | "close" | "same" | "everyone";
export interface VisionResult {
  rule: VisionRule;
  distances: Record<Vision, number>;
  worst: Profile;
  verdict: Verdict;
  /** Profiles in which the pair is hard to tell apart. */
  affected: Profile[];
}
export function checkVision(rule: VisionRule, p: Palette): VisionResult {
  const distances = Object.fromEntries(VISIONS.map((v) => [v, distance(p[rule.a], p[rule.b], v)])) as Record<Vision, number>;
  const profiles = VISIONS.filter((v): v is Profile => v !== "normal");
  const worst = profiles.reduce((a, b) => (distances[b] < distances[a] ? b : a));
  const affected = profiles.filter((v) => distances[v] < DISTINCT);
  const verdict: Verdict = !affected.length ? "clear" : distances.normal < DISTINCT ? "everyone" : distances[worst] < SAME ? "same" : "close";
  return { rule, distances, worst, verdict, affected };
}

export const auditContrast = (p: Palette, level: Level) => CONTRAST_RULES.map((r) => checkContrast(r, p, level));
export const auditVision = (p: Palette) => VISION_RULES.map((r) => checkVision(r, p));
