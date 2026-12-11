/* Colour + type inventory, step 1: scan src/ for every colour and every type style, and map each file to the pages
   (routes) and surfaces (popup, toast, panel...) it renders in.
   Writes scripts/design-inventory/out/scan.json and public/__inventory/resolve-list.json (what the browser resolves).
   Run from frontend/:  node scripts/design-inventory/scan.cjs */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");
const SRC = path.join(ROOT, "src");
const OUT = path.join(__dirname, "out");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(ROOT, "public/__inventory"), { recursive: true });

/* ---------- files ---------- */
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "test" && e.name !== "__tests__") walk(p); }
    else if (/\.(tsx?|css)$/.test(e.name) && !/\.(test|spec|stories)\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts")) files.push(p);
  }
})(SRC);
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, "/");
const fileIdx = new Map(files.map((f, i) => [f, i]));
const text = new Map(files.map((f) => [f, fs.readFileSync(f, "utf8")]));

/* ---------- import graph ---------- */
function resolveImport(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith("@legacy/")) base = path.join(SRC, "legacy", spec.slice(8));
  else if (spec === "sonner") base = path.join(SRC, "lib/toast/index");
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const c of [base, base + ".tsx", base + ".ts", base + ".css", path.join(base, "index.tsx"), path.join(base, "index.ts"), base.replace(/.(js|jsx)$/, ".tsx"), base.replace(/.(js|jsx)$/, ".ts")])
    if (fileIdx.has(c)) return c;
  return null;
}
const deps = new Map();
for (const f of files) {
  const s = text.get(f), out = new Set();
  const re = /(?:from\s+|import\s*\(\s*|import\s+|@import\s+(?:url\()?)["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(s))) { const r = resolveImport(f, m[1]); if (r) out.add(r); }
  deps.set(f, out);
}
function closure(starts, stop = new Set()) {
  const seen = new Set(), st = [...starts];
  while (st.length) { const f = st.pop(); if (seen.has(f) || stop.has(f)) continue; seen.add(f); for (const d of deps.get(f) || []) st.push(d); }
  return seen;
}

/* ---------- routes ---------- */
const APP = path.join(SRC, "App.tsx");
const appSrc = text.get(APP);
const importOf = {};
for (const m of appSrc.matchAll(/import\s+(?:(\w+)|\{([^}]+)\})\s+from\s+["']([^"']+)["']/g)) {
  const target = resolveImport(APP, m[3]);
  if (m[1]) importOf[m[1]] = target;
  if (m[2]) for (const n of m[2].split(",")) { const nm = n.trim().split(/\s+as\s+/).pop(); if (nm) importOf[nm] = target; }
}
for (const m of appSrc.matchAll(/const\s+(\w+)\s*=\s*lazy\(\s*\(\)\s*=>\s*import\(\s*["']([^"']+)["']/g)) importOf[m[1]] = resolveImport(APP, m[2]);
const routes = [];
for (const m of appSrc.matchAll(/<Route\s+path="([^"]+)"\s+element=\{<(\w+)([^>]*)\/?>\s*\}/g)) {
  if (m[2] === "Navigate") continue;
  const file = importOf[m[2]];
  if (!file) continue;
  const props = (m[3] || "").trim();
  routes.push({ path: m[1], component: m[2] + (props ? ` ${props.replace(/\s*\/$/, "")}` : ""), file });
}
// Routes that live in another file (e.g. a nested <Routes> in the panels route file) still count via the component.
const routeFiles = new Set(routes.map((r) => r.file));

/* App shell: everything App.tsx and the layout pull in outside the route pages = shows on every page. */
const shellStarts = [APP, resolveImport(APP, "@/components/layout/AppLayout")].filter(Boolean);
const shell = closure(shellStarts, routeFiles);
const pagesOf = new Map(files.map((f) => [f, new Set()]));
routes.forEach((r, i) => { for (const f of closure([r.file])) pagesOf.get(f).add(i); });

/* ---------- surfaces ---------- */
function surfacesOf(f) {
  const s = text.get(f), p = rel(f).toLowerCase(), out = new Set();
  if (/\/pages\//.test(p)) out.add("Page");
  if (/onboarding/.test(p)) out.add("Onboarding");
  if (/\/settings\/|settings/.test(p)) out.add("Settings");
  if (/\/auth\//.test(p)) out.add("Auth");
  if (/<(Alert)?DialogContent|<Dialog\b|role="dialog"/.test(s) || /\/ui\/(alert-)?dialog\.tsx$/.test(p)) out.add("Popup");
  if (/toast|toaster|sonner/.test(p) || /<Toast\b/.test(s)) out.add("Toast");
  if (/<SheetContent|\/ui\/sheet\.tsx$|<Drawer/.test(s) || /drawer/.test(p)) out.add("Sheet");
  if (/\/panels\/|floatingpanel|panel\.tsx$/.test(p)) out.add("Panel");
  if (/<PopoverContent|<DropdownMenuContent|<SelectContent|<CommandList|<ContextMenuContent|<HoverCardContent|\/ui\/(popover|dropdown-menu|select|command|context-menu|hover-card)\.tsx$/.test(s + p)) out.add("Menu/Popover");
  if (/<TooltipContent|\/ui\/tooltip\.tsx$/.test(s + p)) out.add("Tooltip");
  if (/from\s+["']recharts["']|chart/.test(s.slice(0, 4000) + p)) out.add("Chart");
  if (/\/tables?\/|<Table\b|<TableHeader/.test(p + s)) out.add("Table");
  if (/warning|alert|banner|maintenance|empty|error/.test(p)) out.add("Warning/Banner/State");
  if (/\/aan\//.test(p) || /aan/i.test(path.basename(p))) out.add("Aan");
  if (/\/layout\/|sidebar|taskbar|header|island/.test(p)) out.add("App shell");
  if (/\/legacy\//.test(p)) out.add("Ported (anarix-ui)");
  if (/\/lab\/|\/kit\/kit\.tsx|pages\/kit/.test(p)) out.add("Lab/Kit");
  if (/\.css$/.test(p)) out.add("Stylesheet");
  if (!out.size) out.add("Component");
  return [...out];
}

/* ---------- colour names (tailwind config + default palette) ---------- */
const cfg = fs.readFileSync(path.join(ROOT, "tailwind.config.ts"), "utf8");
const colorsBlock = cfg.slice(cfg.indexOf("colors: {"), cfg.indexOf("boxShadow:"));
const tokenExpr = {};
const tokenNames = new Set(["white", "black", "transparent", "current", "inherit"]);
(function parseColors() {
  const body = colorsBlock.slice("colors: {".length);
  // simpler: line-based nesting
  let prefix = [];
  for (const line of body.split("\n")) {
    const L = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
    let mm; const r = /"?([\w-]+)"?\s*:\s*(\{|"(?:[^"\\]|\\.)*")/g;
    while ((mm = r.exec(L))) {
      if (mm[2] === "{") { prefix.push(mm[1]); }
      else { const full = [...prefix, mm[1]].filter((x) => x !== "DEFAULT").join("-"); tokenNames.add(full); tokenExpr[full] = mm[2].slice(1, -1); if (mm[1] === "DEFAULT") { tokenNames.add(prefix.join("-")); tokenExpr[prefix.join("-")] = mm[2].slice(1, -1); } }
    }
    const closes = (L.match(/\}/g) || []).length;
    for (let c = 0; c < closes; c++) prefix.pop();
  }
})();
const TW_HUES = "slate gray zinc neutral stone red orange amber yellow lime green emerald teal cyan sky blue indigo violet purple fuchsia pink rose".split(" ");
for (const h of TW_HUES) for (const s of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) tokenNames.add(`${h}-${s}`);
const colorAlt = [...tokenNames].sort((a, b) => b.length - a.length).map((s) => s.replace(/[-]/g, "\\-")).join("|");
const PREFIX = "(bg|text|border(?:-[xytrblse])?|ring-offset|ring|fill|stroke|from|via|to|shadow|outline|divide|placeholder|accent|caret|decoration)";
const variantRe = "((?:[\\w\\-\\[\\]&=\"'>:*.()#@/]+?:)*)";
const colorClassRe = new RegExp(`(?<![\\w\\-/])${variantRe}(!?)${PREFIX}-(${colorAlt}|\\[[^\\]\\s]+\\])(?:\\/(\\d+(?:\\.\\d+)?|\\[[^\\]]+\\]))?(?![\\w\\-])`, "g");
const SHADOW_KEYS = new Set(["e1", "e2", "e3", "card", "sm", "md", "lg", "xl", "2xl", "inner", "none"]);
const isColorArb = (v) => /^\[(#|rgb|hsl|var\(--|color:|oklch|lab\()/.test(v);

/* ---------- type classes ---------- */
const SIZE_KEYS = "2xs|caption|xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl";
const sizeRe = new RegExp(`(?<![\\w\\-/])${variantRe}(!?)text-(${SIZE_KEYS}|\\[[^\\]\\s]+\\])(?:\\/([\\w.\\[\\]]+))?(?![\\w\\-])`, "g");
const weightRe = new RegExp(`(?<![\\w\\-/])${variantRe}(!?)font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black|\\[\\d+\\])(?![\\w\\-])`, "g");
const familyRe = new RegExp(`(?<![\\w\\-/])${variantRe}(!?)font-(heading|body|sans|serif|mono|aan|\\[[^\\]\\s]+\\])(?![\\w\\-])`, "g");
const leadingRe = new RegExp(`(?<![\\w\\-/])${variantRe}(!?)leading-(none|tight|snug|normal|relaxed|loose|\\d+|\\[[^\\]\\s]+\\])(?![\\w\\-])`, "g");
const trackingRe = new RegExp(`(?<![\\w\\-/])${variantRe}(!?)tracking-(tighter|tight|normal|wide|wider|widest|\\[[^\\]\\s]+\\])(?![\\w\\-])`, "g");
const styleRe = new RegExp(`(?<![\\w\\-/])${variantRe}(!?)(italic|not-italic|uppercase|lowercase|capitalize|normal-case|underline|overline|line-through|no-underline|tabular-nums|lining-nums|oldstyle-nums|proportional-nums|slashed-zero|ordinal|truncate|antialiased|subpixel-antialiased)(?![\\w\\-])`, "g");

/* ---------- extraction ---------- */
const colors = {};   // key -> { kind, label, ..., uses: [[file,line,variant]] }
const type = {};     // key -> { cat, label, ..., uses }
const combos = {};   // size|weight|family -> uses
const varDefs = {};  // --name -> [{file,line,selector,value}]
const resolveList = new Set(); // what the browser has to resolve (light + dark)
const add = (bag, key, init, use) => { (bag[key] ||= { ...init, uses: [] }).uses.push(use); };

function stripComments(src, isCss) {
  // keep line numbers: blank out comment chars
  let out = "", i = 0, inBlock = false, inStr = null;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (inBlock) { if (c === "*" && n === "/") { inBlock = false; out += "  "; i += 2; continue; } out += c === "\n" ? "\n" : " "; i++; continue; }
    if (inStr) { out += c; if (c === "\\") { out += n || ""; i += 2; continue; } if (c === inStr) inStr = null; i++; continue; }
    if (c === "/" && n === "*") { inBlock = true; out += "  "; i += 2; continue; }
    if (!isCss && c === "/" && n === "/" ) { while (i < src.length && src[i] !== "\n") { out += " "; i++; } continue; }
    if (!isCss && (c === '"' || c === "'" || c === "`")) inStr = c;
    out += c; i++;
  }
  return out;
}

const COLOR_PROPS = /^(color|background|background-color|background-image|border|border-[a-z-]*color|border-(top|right|bottom|left)|outline|outline-color|fill|stroke|box-shadow|text-shadow|caret-color|accent-color|text-decoration-color|column-rule-color|stop-color|scrollbar-color|--[\w-]+|filter|mask|-webkit-text-fill-color|text-decoration)$/;
const NAMED = /\b(white|black|transparent|currentColor|currentcolor|red|blue|green|gray|grey|orange|yellow|purple|pink)\b/;

for (const f of files) {
  const fi = fileIdx.get(f), isCss = f.endsWith(".css"), legacy = /[\\/]legacy[\\/]/.test(f);
  const clean = stripComments(text.get(f), isCss);
  const lines = clean.split("\n");
  const selStack = [];
  lines.forEach((L, li) => {
    const ln = li + 1;
    if (isCss) {
      // selector tracking
      const opens = L.match(/^([^{}]*)\{/);
      if (opens && opens[1].trim()) selStack.push(opens[1].trim());
      const decl = L.match(/^\s*(--[\w-]+|[a-z-]+)\s*:\s*(.+?);?\s*$/);
      const sel = selStack.filter((s) => !s.startsWith("@layer")).join(" › ") || "(top level)";
      if (decl && !L.includes("{")) {
        const prop = decl[1], val = decl[2].replace(/;$/, "").trim();
        if (prop.startsWith("--")) (varDefs[prop] ||= []).push({ f: fi, l: ln, sel, val });
        if (COLOR_PROPS.test(prop) && !prop.startsWith("--")) scanColorValue(val, fi, ln, `css ${prop} @ ${sel}`, legacy);
        if (prop.startsWith("--") ) scanColorValue(val, fi, ln, `defines ${prop} @ ${sel}`, legacy, true);
        if (/^(font-size|font-weight|font-family|font|line-height|letter-spacing|font-style|text-transform|font-variant-numeric)$/.test(prop))
          add(type, `css|${prop}|${val}`, { cat: cssCat(prop), label: `${prop}: ${val}`, css: true, prop, val }, [fi, ln, sel]);
      }
      // @apply
      const ap = L.match(/@apply\s+([^;]+)/);
      if (ap) scanClasses(ap[1], fi, ln, legacy, "@apply @ " + sel);
      const closes = (L.match(/\}/g) || []).length;
      for (let c = 0; c < closes; c++) selStack.pop();
      return;
    }
    scanClasses(L, fi, ln, legacy, "");
    scanColorValue(L, fi, ln, "", legacy);
    // CSS written inside TS (styled-components / css`` in the ported pages)
    for (const m of L.matchAll(/(?<![\w-])(font-size|font-weight|font-family|line-height|letter-spacing|font-style|text-transform)\s*:\s*([^;`"'{}]+);/g))
      add(type, `css|${m[1]}|${m[2].trim()}`, { cat: cssCat(m[1]), label: `${m[1]}: ${m[2].trim()}`, css: true, prop: m[1], val: m[2].trim() }, [fi, ln, "CSS in TS"]);
    // inline type styles
    for (const m of L.matchAll(/\b(fontSize|fontWeight|fontFamily|lineHeight|letterSpacing|fontStyle|textTransform)\s*[:=]\s*(\{\s*)?("[^"]*"|'[^']*'|`[^`]*`|[\w.\-]+(?:\s*\*\s*[\w.]+)?)/g)) {
      const prop = m[1], val = m[3].replace(/^["'`]|["'`]$/g, "");
      const kebab = prop.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
      add(type, `inline|${kebab}|${val}`, { cat: cssCat(kebab), label: `${prop}: ${val}`, inline: true, prop: kebab, val }, [fi, ln, "inline style / prop"]);
    }
  });
}

function cssCat(p) {
  return { "font-size": "size", "font-weight": "weight", "font-family": "family", font: "family", "line-height": "leading", "letter-spacing": "tracking", "font-style": "style", "text-transform": "style", "font-variant-numeric": "style" }[p];
}

function scanClasses(L, fi, ln, legacy, ctx) {
  const ctxTag = legacy ? "np" : "app";
  for (const m of L.matchAll(colorClassRe)) {
    const [, variants, , prefix, name, op] = m;
    if (name.startsWith("[") && !isColorArb(name)) continue;
    if (prefix === "shadow" && SHADOW_KEYS.has(name)) continue;
    if (prefix === "text" && name.startsWith("[") && /^\[\d|^\[clamp|^\[calc|px\]$|rem\]$|em\]$/.test(name)) continue;
    const util = `${prefix}-${name}${op ? "/" + op : ""}`;
    add(colors, `cls|${name}${op ? "/" + op : ""}`, { kind: "class", token: name, opacity: op || null }, [fi, ln, (variants || "") + prefix + (ctx ? " " + ctx : "")]);
    resolveList.add(`${ctxTag}|${prefix}-${name}${op ? "/" + op : ""}`);
  }
  // combos: one className string ≈ one element
  for (const strM of L.matchAll(/(?:className|class)=\s*(?:\{?\s*(?:cn\()?)?["'`]([^"'`]+)["'`]|cn\(([^)]*)\)|@apply\s+([^;]+)/g)) {
    const s = strM[1] || strM[2] || strM[3] || "";
    const size = [...s.matchAll(sizeRe)].filter((x) => !x[1] && !(x[3].startsWith("[") && !/px|rem|em|calc|clamp/.test(x[3]))).map((x) => x[3])[0];
    const weight = [...s.matchAll(weightRe)].filter((x) => !x[1]).map((x) => x[3])[0];
    const fam = [...s.matchAll(familyRe)].filter((x) => !x[1]).map((x) => x[3])[0];
    if (size || weight) add(combos, `${size || "inherit"}|${weight || "inherit"}|${fam || "inherit"}`, { size: size || null, weight: weight || null, family: fam || null }, [fi, ln, ""]);
  }
  const T = (re, cat, pref) => {
    for (const m of L.matchAll(re)) {
      const v = m[3];
      if (cat === "size" && v.startsWith("[") && !/px|rem|em|calc|clamp|vw/.test(v)) continue;
      add(type, `cls|${pref}${v}`, { cat, label: pref + v, cls: pref + v }, [fi, ln, (m[1] || "") + (ctx ? " " + ctx : "")]);
      resolveList.add(`${ctxTag}|${pref}${v}`);
    }
  };
  T(sizeRe, "size", "text-"); T(weightRe, "weight", "font-"); T(familyRe, "family", "font-");
  T(leadingRe, "leading", "leading-"); T(trackingRe, "tracking", "tracking-");
  for (const m of L.matchAll(styleRe)) add(type, `cls|${m[3]}`, { cat: "style", label: m[3], cls: m[3] }, [fi, ln, (m[1] || "") + (ctx ? " " + ctx : "")]);
}

function scanColorValue(L, fi, ln, ctx, legacy, isDef) {
  // hsl()/rgb() with var refs or literals
  for (const m of L.matchAll(/\b(rgba?|hsla?|oklch|color-mix)\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g)) {
    const inner = m[2];
    const v = inner.match(/var\(\s*(--[\w-]+)/);
    if (v && m[1].startsWith("hsl")) {
      const alpha = (inner.split("/")[1] || "").trim() || null;
      add(colors, `var|${v[1]}|${alpha || ""}`, { kind: "varref", token: v[1], alpha }, [fi, ln, ctx || "hsl(var()) in code"]);
      resolveList.add(`var|hsl(var(${v[1]})${alpha ? " / " + alpha : ""})`);
    } else if (!/\$\{/.test(inner) && !/var\(/.test(inner)) {
      const lit = `${m[1]}(${inner.trim()})`;
      add(colors, `lit|${lit.replace(/\s+/g, " ")}`, { kind: "literal", value: lit.replace(/\s+/g, " ") }, [fi, ln, ctx || "literal in code"]);
    } else if (/var\(/.test(inner)) {
      const lit = `${m[1]}(${inner.trim()})`.replace(/\s+/g, " ");
      add(colors, `expr|${lit}`, { kind: "expr", value: lit }, [fi, ln, ctx || "colour expression"]);
      resolveList.add(`expr|${lit}`);
    }
  }
  for (const m of L.matchAll(/(?<![\w&/#-])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g)) {
    if (/^\d{3,4}$/.test(m[1]) && !/["'`:(,\s]#/.test(L.slice(Math.max(0, m.index - 1), m.index + 1))) continue;
    const before = L.slice(Math.max(0, m.index - 1), m.index);
    if (!/["'`:(,\s\[=]/.test(before)) continue;
    add(colors, `hex|#${m[1].toLowerCase()}`, { kind: "hex", value: `#${m[1].toLowerCase()}` }, [fi, ln, ctx || "hex in code"]);
  }
  // bare var(--x) used as a colour in inline styles / chart props / css colour props
  if (!isDef) for (const m of L.matchAll(/(?<!hsla?\(\s*)var\((--[\w-]+)\)/g)) {
    const pre = L.slice(Math.max(0, m.index - 5), m.index);
    if (/hsla?\(\s*$/.test(pre)) continue;
    add(colors, `bare|${m[1]}`, { kind: "barevar", token: m[1] }, [fi, ln, ctx || "var() in code"]);
  }
  // named colours in colour props / svg attrs
  const named = L.match(/\b(fill|stroke|stopColor|stop-color|color|background|backgroundColor|borderColor)\s*[=:]\s*\{?\s*["']([a-zA-Z]+)["']/);
  if (named && NAMED.test(named[2]) && named[2] !== "none") add(colors, `named|${named[2]}`, { kind: "named", value: named[2] }, [fi, ln, ctx || named[1]]);
  if (ctx.startsWith("css")) { const nm = L.match(/:\s*([^;]*)/); if (nm) for (const w of nm[1].matchAll(/\b(white|black|transparent|currentColor|currentcolor|inherit)\b/g)) add(colors, `named|${w[1]}`, { kind: "named", value: w[1] }, [fi, ln, ctx]); }
}


const scan = {
  generated: new Date().toISOString(),
  files: files.map((f) => ({ path: rel(f), pages: [...pagesOf.get(f)], shell: shell.has(f), surfaces: surfacesOf(f), legacy: /[\\/]legacy[\\/]/.test(f) })),
  routes: routes.map((r) => ({ path: r.path, component: r.component, file: fileIdx.get(r.file) })),
  colors, type, combos, varDefs, tokenExpr,
};
fs.writeFileSync(path.join(OUT, "scan.json"), JSON.stringify(scan));
const varNames = Object.keys(varDefs);
fs.writeFileSync(path.join(ROOT, "public/__inventory/resolve-list.json"), JSON.stringify({ items: [...resolveList], vars: varNames, tokenExpr }));
console.log("files", files.length, "routes", routes.length, "colour keys", Object.keys(colors).length, "type keys", Object.keys(type).length,
  "combos", Object.keys(combos).length, "vars", varNames.length, "resolve", resolveList.size,
  "uses", Object.values(colors).reduce((a, c) => a + c.uses.length, 0), Object.values(type).reduce((a, c) => a + c.uses.length, 0));
