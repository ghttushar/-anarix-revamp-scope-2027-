import { createElement, type ReactNode } from "react";

/**
 * "Ann" always reads in Ann's own face (Righteous, .font-aan), in every sentence: buttons, toasts, alerts, meeting
 * notes, tooltips. Rather than wrap each string by hand, the app's JSX runtime (jsx-runtime.ts here, wired in
 * vite.config.ts) passes every element's children through `annifyProps`: a text child that contains the word "Ann"
 * is split so the word sits in its own span. React only ever sees the finished children, so nothing is patched in
 * the DOM afterwards. Attributes (placeholder, title, aria-label) stay plain text: they can't hold a font.
 */
const WORD = /\bAnn\b/;
const SPLIT = /\b(Ann)\b/g;
// Elements whose children must stay plain text.
const PLAIN = new Set(["option", "textarea", "title", "style", "script", "text", "tspan", "code", "pre"]);
const WORD_CLASS = "font-aan inline-block text-[1.05em] leading-none tracking-normal normal-case";

function split(text: string, k: string): ReactNode[] {
  return text.split(SPLIT).map((part, i) =>
    part === "Ann" ? createElement("span", { key: `ann-${k}-${i}`, className: WORD_CLASS, "data-ann-word": "" }, "Ann") : part,
  );
}

export function annifyProps(type: unknown, props: Record<string, unknown> | null | undefined) {
  const children = props?.children;
  if (children == null) return props;
  if (typeof type === "string" && PLAIN.has(type)) return props;
  const cls = props!.className;
  if (typeof cls === "string" && cls.includes("font-aan")) return props;
  if (typeof children === "string") {
    return WORD.test(children) ? { ...props, children: split(children, "0") } : props;
  }
  if (Array.isArray(children) && children.some((c) => typeof c === "string" && WORD.test(c))) {
    return {
      ...props,
      children: children.map((c, i) =>
        typeof c === "string" && WORD.test(c) ? createElement("span", { key: `ann-${i}`, "data-ann-text": "" }, ...split(c, String(i))) : c,
      ),
    };
  }
  return props;
}
