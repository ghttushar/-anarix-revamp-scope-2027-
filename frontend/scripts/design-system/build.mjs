/*
  Builds public/design-inventory/design-system.html: the whole design system page as one standalone file, light and dark.
  Run from frontend/ with the dev server up:   node scripts/design-system/build.mjs
  Options: --base=http://localhost:8080  --out=path.html  --only=tables,charts
*/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { inParallel, openBrowser, openSection } from "./browser.mjs";
import { capture } from "./capture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const option = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const BASE = option("base", "http://localhost:8080");
const OUT = path.resolve(ROOT, option("out", "public/design-inventory/design-system.html"));
const THEMES = ["light", "dark"];
const started = Date.now();

if (!(await fetch(BASE).catch(() => null))?.ok) {
  console.error(`Nothing is running at ${BASE}. Start the dev server first (npm run dev).`);
  process.exit(1);
}

/* ---------- 1. read every section, in both themes ---------- */
const browser = await openBrowser();
let sections, taken;
try {
  const first = await browser.page(`${BASE}/design-system/foundations?theme=light`);
  await first.until("!!document.querySelector('nav[aria-label=Sections]')");
  sections = await first.evaluate(() => [...document.querySelectorAll("nav[aria-label=Sections] a")].map((a) => ({ id: a.getAttribute("href").split("/")[2], title: a.textContent })).filter((s) => s.id));
  await first.close();
  const only = option("only")?.split(",");
  if (only) sections = sections.filter((s) => only.includes(s.id));

  const jobs = sections.flatMap(({ id }) => THEMES.map((theme) => ({ id, theme })));
  const results = await inParallel(jobs, 4, async ({ id, theme }) => {
    const page = await openSection(browser, BASE, id, theme);
    const result = await page.evaluate(capture);
    [...result.problems, ...page.log.filter((l) => l.startsWith("[design system]"))].forEach((p) => console.warn(`  ${id} (${theme}): ${p}`));
    await page.close();
    return { ...result, theme };
  });
  taken = new Map(results.map((r) => [`${r.id}|${r.theme}`, r]));
} finally {
  await browser.close();
}
const all = [...taken.values()];

/* ---------- 2. the CSS: only what's used, with fonts and pictures inside ---------- */
const order = new Map(); // key -> [wrap, css, use, base]
for (const r of all)
  for (const [wrap, css, use, base] of r.rules) {
    const key = `${wrap.join("|")}|${css}`;
    const known = order.get(key);
    if (!known) order.set(key, [wrap, css, use, base]);
    else if (use === 1) known[2] = 1;
  }
const kept = [...order.values()].filter(([, , use]) => use === 1);
const everything = kept.map(([, css]) => css).join("\n") + all.map((r) => r.groups.map((g) => g.html).join("")).join("");
const families = new Set(all.flatMap((r) => r.fonts));
const rules = [...order.values()].filter(([, , use]) => {
  if (typeof use !== "string") return use === 1;
  return use.startsWith("font:") ? families.has(use.slice(5)) : new RegExp(`(^|[^\\w-])${use}([^\\w-]|$)`).test(everything);
});

const files = new Map();
async function inline(css, base) {
  let out = css;
  for (const [whole, raw] of css.matchAll(/url\(["']?((?!data:|#)[^"')]+)["']?\)/g)) {
    const url = new URL(raw, base).href;
    if (!files.has(url)) {
      const res = await fetch(url);
      const type = /\.woff2(\?|$)/.test(url) ? "font/woff2" : res.headers.get("content-type")?.split(";")[0] ?? "application/octet-stream";
      files.set(url, res.ok ? `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}` : url);
    }
    out = out.replace(whole, `url("${files.get(url)}")`);
  }
  return out;
}

/** Google's font sheets: the Latin files, once each (a variable font lists the same file for every weight). */
async function webFonts(href) {
  const css = await (await fetch(href, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" } })).text();
  const faces = new Map();
  for (const [block] of css.matchAll(/@font-face\s*\{[^}]+\}/g)) {
    const get = (p) => block.match(new RegExp(`${p}:\\s*([^;]+);`))?.[1].trim();
    if (!families.has(get("font-family").replace(/["']/g, "")) || !(get("unicode-range") ?? "U+0000-00FF").includes("U+0000-00FF")) continue;
    const src = get("src").match(/url\(([^)]+)\)/)[1];
    const face = faces.get(src) ?? { block, weights: [] };
    face.weights.push(...get("font-weight").split(" ").map(Number));
    faces.set(src, face);
  }
  return Promise.all([...faces.values()].map(({ block, weights }) => {
    const [from, to] = [Math.min(...weights), Math.max(...weights)];
    return inline(block.replace(/font-weight:[^;]+;/, `font-weight: ${from === to ? from : `${from} ${to}`};`), href);
  }));
}

const chunks = [];
for (const href of new Set(all.flatMap((r) => r.imports))) chunks.push(...(await webFonts(href)));
let open = "";
let depth = 0;
for (const [wrap, css, , base] of rules) {
  const key = wrap.join("|");
  if (key !== open) {
    if (depth) chunks.push("}".repeat(depth));
    if (wrap.length) chunks.push(wrap.map((w) => `${w}{`).join(""));
    [open, depth] = [key, wrap.length];
  }
  chunks.push(await inline(css, base));
}
if (depth) chunks.push("}".repeat(depth));
chunks.push(
  'html:not(.dark) [data-only="dark"], html.dark [data-only="light"] { display: none !important; }',
  'html.dark [data-only="light"]:first-child + [data-only="dark"] { margin-top: 0 !important; }',
  `body { min-width: 1600px; }`, // charts were drawn for this width
);

/* ---------- 3. the page: one copy of what's the same in both themes, two of what isn't ---------- */
const cssIds = new Set(all.flatMap((r) => r.cssIds));
let copies = 0;
/** Ids are only unique within the piece they came from (chart clips, gradients), so each piece gets its own. */
function own(html) {
  const prefix = `d${(copies++).toString(36)}-`;
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]).filter((id) => !cssIds.has(id)));
  if (!ids.size) return html;
  const name = (id) => (ids.has(id) ? prefix + id : id);
  return html
    .replace(/(\sid=")([^"]+)"/g, (_, a, id) => `${a}${name(id)}"`)
    .replace(/(url\((?:&quot;|["'])?#)([^)"'&]+)/g, (_, a, id) => a + name(id))
    .replace(/((?:xlink:)?href="#)([^"]+)"/g, (_, a, id) => `${a}${name(id)}"`);
}
const only = (html, theme) => own(html.replace(/^<(\w+)/, `<$1 data-only="${theme}"`));
const both = (light, dark) => (light === dark ? own(light) : only(light, "light") + only(dark, "dark"));

let same = 0, twice = 0;
const body = sections.map(({ id }) => {
  const [l, d] = THEMES.map((t) => taken.get(`${id}|${t}`));
  if (l.groups.length !== d.groups.length) throw new Error(`${id}: light and dark show different groups`);
  const groups = l.groups.map((g, i) => {
    g.html === d.groups[i].html ? same++ : twice++;
    return both(g.html, d.groups[i].html);
  });
  return `<article id="${id}" class="${l.page.article}">\n${l.intro}\n<div class="space-y-14"${id === "motion" ? " data-motion-root" : ""}>\n${groups.join("\n")}\n</div>\n</article>`;
});

const { page } = taken.get(`${sections[0].id}|light`);
const dark = taken.get(`${sections[0].id}|dark`).page;
const link = "rounded-md px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-hover";
const attrs = (o) => Object.entries(o).map(([k, v]) => ` ${k}="${v.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`).join("");
const player = ts.transpileModule(fs.readFileSync(path.join(ROOT, "src/pages/design-system/motion/play.ts"), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText.replace(/^export /m, "");

const html = `<!doctype html>
<html${attrs({ ...page.html, class: page.html.class ?? "light" })}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1600">
<title>Anarix design system</title>
<!-- Made by scripts/design-system/build.mjs from the app's own components. Don't edit it by hand: run the script again. -->
<style>
${chunks.join("\n").replace(/<\/style/gi, "<\\/style")}
</style>
<script>if (/[?&]theme=dark/.test(location.search)) document.documentElement.classList.replace("light", "dark") || document.documentElement.classList.add("dark");</script>
</head>
<body${attrs(page.body)}>
<div class="${page.wrap}">
<main class="${page.main}">
<div class="mb-14 space-y-6">
${both(page.header, dark.header)}
<div class="flex items-start justify-between gap-6">
<nav aria-label="Sections" class="-mx-2.5 flex flex-wrap gap-1">${sections.map((s) => `<a href="#${s.id}" class="${link}">${s.title}</a>`).join("")}</nav>
<div class="flex shrink-0 items-center gap-1">${THEMES.map((t) => `<button type="button" data-theme-button="${t}" class="${link} capitalize">${t}</button>`).join("")}</div>
</div>
</div>
<div class="space-y-20">
${body.join("\n")}
</div>
</main>
</div>
<script>
(() => {
  const root = document.documentElement;
  const on = ["bg-selected", "font-medium", "text-primary-text"];
  const buttons = document.querySelectorAll("[data-theme-button]");
  const show = (theme) => {
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    buttons.forEach((b) => { const is = b.dataset.themeButton === theme; b.setAttribute("aria-pressed", is); on.forEach((c) => b.classList.toggle(c, is)); });
  };
  buttons.forEach((b) => b.addEventListener("click", () => show(b.dataset.themeButton)));
  show(root.classList.contains("dark") ? "dark" : "light");
  document.querySelectorAll("[data-scroll]").forEach((el) => { [el.scrollLeft, el.scrollTop] = el.dataset.scroll.split(",").map(Number); });
  ${player}
  const motion = document.querySelector("[data-motion-root]");
  if (motion) installMotionPlayer(motion);
})();
</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
console.log(`${path.relative(ROOT, OUT)}: ${mb(html.length)} (styles ${mb(chunks.join("").length)}), ${sections.length} sections, ${same} groups shared by both themes, ${twice} drawn twice. ${Math.round((Date.now() - started) / 1000)} s.`);
