/**
 * Shows an element's true hover / focus / pressed look without a pointer. The app's own rules are edited in place, so
 * `.x:hover` also answers to `.x.is-hover` (same specificity, same position in the cascade): a specimen with the class
 * looks exactly like the real thing under the mouse, and no style is written twice. The classes are used only on the
 * design system page.
 */
const STATES: [RegExp, string][] = [
  [/:hover(?![\w-])/g, ":is(:hover, .is-hover)"],
  [/:focus-visible(?![\w-])/g, ":is(:focus-visible, .is-focus)"],
  [/:focus-within(?![\w-])/g, ":is(:focus-within, .is-focus)"],
  [/:focus(?![\w-])/g, ":is(:focus, .is-focus)"],
  [/:active(?![\w-])/g, ":is(:active, .is-active)"],
];

function walk(rules: CSSRuleList) {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      const before = rule.selectorText;
      if (!/(?<!\\):(hover|focus|active)/.test(before) || before.includes(".is-")) continue;
      // a Tailwind class name holds an escaped "\:hover"; only the real pseudo-class (not escaped) is widened
      const next = STATES.reduce((s, [re, to]) => s.replace(new RegExp(`(?<!\\\\)${re.source}`, "g"), to), before);
      if (next !== before) rule.selectorText = next;
    } else if ("cssRules" in rule) {
      walk((rule as CSSGroupingRule).cssRules);
    }
  }
}

export function installForcedStates() {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules);
    } catch {
      /* a stylesheet from another site can't be read, and has none of our classes */
    }
  }
}
