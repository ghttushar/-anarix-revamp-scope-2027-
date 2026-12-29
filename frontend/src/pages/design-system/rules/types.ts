import type { ReactNode } from "react";

/** One rule the app follows, written so a developer can build from it alone. */
export interface Rule {
  /** The rule as an instruction: "Work out an inner corner from the outer one". */
  rule: string;
  /** Why it's a rule, in one or two sentences. */
  why?: string;
  /** Exact values: what it is, then the number, token or formula. */
  values?: [string, string][];
  /** What following it looks like. */
  yes?: string;
  /** The mistake it prevents. */
  no?: string;
  /** Where it lives: file paths and component names. */
  code?: string[];
}

export interface RuleGroup {
  title: string;
  note?: string;
  /** Drawn above the rules: a diagram, a table, a piece of code. */
  figure?: ReactNode;
  rules: Rule[];
}
