/**
 * Interface size (src/lib/uiScale.ts) zooms the page, and viewport units don't take part in that: 100vh would be taller
 * than the window at 120%. Divide them by the size. At 100% --ui-scale is unset and every value is what was written.
 */
const viewportUnits = () => ({
  postcssPlugin: "ui-scale-viewport-units",
  Declaration(decl) {
    if (!/\d[sdl]?v(h|w|min|max)\b/.test(decl.value) || decl.value.includes("--ui-scale") || decl.value.includes("url(")) return;
    decl.value = decl.value.replace(/(?<![\w-])(-?\d*\.?\d+[sdl]?v(?:h|w|min|max))\b/g, "calc($1 / var(--ui-scale, 1))");
  },
});
viewportUnits.postcss = true;

export default {
  plugins: [(await import("tailwindcss")).default, viewportUnits(), (await import("autoprefixer")).default],
};
