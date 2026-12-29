import { useEffect, useState } from "react";
import { over, parseColour, toHex, type RGB } from "@/lib/cvd/colour";

/**
 * Reads the app's real colours in both themes at once. A hidden frame holds a copy of the app's stylesheets with the
 * other theme's class on it, so the values shown are the ones the app uses, never a list kept by hand.
 */
export interface Token {
  name: string;
  /** A CSS colour, usually `hsl(var(--primary))`. */
  css: string;
  /** Where it's used. */
  use: string;
  /** For a see-through colour: what it lies over. The hex shown is the result. */
  on?: string;
}
export type Resolved = Record<"light" | "dark", Record<string, string>>;

async function readBoth(tokens: Token[]): Promise<Resolved> {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
  document.body.append(frame);
  try {
    const doc = frame.contentDocument!;
    const css = Array.from(document.styleSheets)
      .map((s) => {
        try {
          return Array.from(s.cssRules).map((r) => r.cssText).join("\n");
        } catch {
          return "";
        }
      })
      .join("\n");
    const style = doc.createElement("style");
    style.textContent = css;
    doc.head.append(style);
    const root = doc.documentElement;
    root.dataset.kit = "pro";
    root.setAttribute("data-soft-page", "");
    const probe = doc.createElement("i");
    doc.body.append(probe);
    const colour = (value: string) => {
      probe.style.color = "";
      probe.style.color = value;
      return parseColour(doc.defaultView!.getComputedStyle(probe).color);
    };
    const out: Resolved = { light: {}, dark: {} };
    for (const theme of ["light", "dark"] as const) {
      root.className = theme;
      for (const t of tokens) {
        const c = colour(t.css);
        if (!c) continue;
        const under = t.on ? colour(t.on) : null;
        out[theme][t.name] = toHex(under ? over(c, [under[0], under[1], under[2]] as RGB) : [c[0], c[1], c[2]]);
      }
    }
    return out;
  } finally {
    frame.remove();
  }
}

export function useThemeTokens(tokens: Token[]) {
  const [values, setValues] = useState<Resolved | null>(null);
  useEffect(() => {
    let live = true;
    void readBoth(tokens).then((v) => live && setValues(v));
    return () => {
      live = false;
    };
  }, [tokens]);
  return values;
}
