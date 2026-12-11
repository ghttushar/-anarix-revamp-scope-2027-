/* Colour + type inventory, step 3: join scan.json (where things are used) with resolved.json (what they render as in
   light and dark) into public/design-inventory/colors-type-inventory.html.
   Run from frontend/:  node scripts/design-inventory/build.cjs */
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const scan = JSON.parse(fs.readFileSync(path.join(__dirname, "out/scan.json"), "utf8"));
const res = JSON.parse(fs.readFileSync(path.join(__dirname, "out/resolved.json"), "utf8"));
const L = res.light, D = res.dark;
const ROOT_PX = parseFloat(L.root) || 18, NP_PX = 11;

/* ---------- colour helpers ---------- */
function parseColor(s) {
  if (!s) return null;
  s = s.trim();
  let m;
  if ((m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/)))
    return [+m[1], +m[2], +m[3], m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]];
  if ((m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/))) {
    const [r, g, b] = hsl2rgb(+m[1], +m[2], +m[3]);
    return [r, g, b, m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]];
  }
  if ((m = s.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+))?\)$/)))
    return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : +m[4]];
  if ((m = s.match(/^#([0-9a-f]{3,8})$/i))) {
    let h = m[1];
    if (h.length <= 4) h = h.split("").map((c) => c + c).join("");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  if (/^[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%$/.test(s)) { const [h, S, l] = s.split(/\s+/).map(parseFloat); return [...hsl2rgb(h, S, l), 1]; }
  const named = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0], red: [255, 0, 0, 1] };
  return named[s.toLowerCase()] || null;
}
function hsl2rgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
const hx = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0").toUpperCase();
function fmt(css) {
  const c = parseColor(css);
  if (!c) return css ? { css, hex: css } : null;
  const hex = "#" + hx(c[0]) + hx(c[1]) + hx(c[2]);
  return { css: `rgba(${c.map((v, i) => (i < 3 ? Math.round(v) : +v.toFixed(3))).join(",")})`, hex: c[3] < 1 ? `${hex} · ${Math.round(c[3] * 100)}%` : hex };
}
const isColorRaw = (raw) => !!raw && (/^[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%$/.test(raw) || /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|oklch\(|color\(|color-mix\()/i.test(raw) || /^(white|black|transparent)$/i.test(raw));
const hasColorInside = (raw) => /(rgba?\(|hsla?\(|#[0-9a-f]{3,8}\b)/i.test(raw || "");

/* ---------- shared tables ---------- */
const ctxList = [], ctxIdx = new Map();
const ctx = (s) => { s = s || ""; if (!ctxIdx.has(s)) { ctxIdx.set(s, ctxList.length); ctxList.push(s); } return ctxIdx.get(s); };
const packUses = (uses) => uses.map(([f, l, c]) => [f, l, ctx(c)]);

const varToTokens = {}; // --x -> [token names]
for (const [tok, ex] of Object.entries(scan.tokenExpr)) { const m = ex.match(/var\((--[\w-]+)\)/); if (m) (varToTokens[m[1]] ||= []).push(tok); }
const OFF_PALETTE = /^(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+$/;

const colors = [];
/* 1. CSS variables (theme tokens) */
const classByToken = {};
for (const [k, v] of Object.entries(scan.colors)) if (v.kind === "class") (classByToken[v.token] ||= []).push(k);
for (const [name, defs] of Object.entries(scan.varDefs)) {
  const lv = L.vars[name] || {}, dv = D.vars[name] || {};
  const rawL = lv.raw || defs[0].val, rawD = dv.raw || rawL;
  const colour = isColorRaw(rawL) || isColorRaw(rawD) || defs.some((d) => isColorRaw(d.val.replace(/\s*!important/, "")) || /^hsl\(var|^var\(--(peri|haze|grey|info|danger|positive|caution|primary|card|surface|border|muted|foreground)/.test(d.val));
  const shadowish = !colour && (hasColorInside(rawL) || hasColorInside(rawD) || defs.some((d) => hasColorInside(d.val)));
  if (!colour && !shadowish) continue;
  const tokens = varToTokens[name] || [];
  const through = {};
  let uses = [];
  for (const t of tokens) for (const k of classByToken[t] || []) { through[k.slice(4)] = scan.colors[k].uses.length; uses = uses.concat(scan.colors[k].uses); }
  for (const [k, v] of Object.entries(scan.colors)) if ((v.kind === "varref" || v.kind === "barevar") && v.token === name) { through[v.kind === "varref" ? `hsl(var(${name})${v.alpha ? " / " + v.alpha : ""})` : `var(${name})`] = v.uses.length; uses = uses.concat(v.uses); }
  const family = name.match(/^--(peri|haze|grey|info|danger|positive|caution|chart|sidebar|aan|ccd|pf|np|coral|k-shadow|status|tone)/)?.[1];
  colors.push({
    g: shadowish ? "shadow" : "var", name, fam: family || "semantic",
    l: colour ? fmt(lv.color) : null, d: colour ? fmt(dv.color) : null,
    rawL, rawD, rawNp: lv.rawNp,
    defs: defs.map((d) => [d.f, d.l, d.sel, d.val]),
    through, tokens, u: packUses(uses),
  });
}
/* 2. Tailwind colour classes */
const ctxTag = (f) => (scan.files[f].legacy ? "np" : "app");
for (const [k, v] of Object.entries(scan.colors)) {
  if (v.kind !== "class") continue;
  const name = k.slice(4), props = {}, variants = {};
  for (const [f, , c] of v.uses) { const parts = c.split(" ")[0].split(":"); const p = parts.pop(); props[p] = (props[p] || 0) + 1; parts.map((x) => x.replace(/^["'`*]+/, "")).forEach((x) => x && (variants[x] = (variants[x] || 0) + 1)); }
  // resolved value: first usable prefix in the first context it appears in
  let lc = null, dc = null;
  for (const [f, , c] of v.uses) {
    const p = c.split(" ")[0].split(":").pop(), key = `${ctxTag(f)}|${p}-${name}`;
    if (L.items[key]?.color) { lc = L.items[key].color; dc = D.items[key]?.color; break; }
  }
  const tags = [];
  if (OFF_PALETTE.test(v.token)) tags.push("Tailwind default (off-palette)");
  if (v.token.startsWith("[")) tags.push("Arbitrary value");
  if (v.uses.some(([f]) => scan.files[f].legacy)) tags.push("Ported page");
  const tokVar = (scan.tokenExpr[v.token] || "").match(/var\((--[\w-]+)\)/)?.[1];
  colors.push({ g: "class", name, fam: famOf(v.token), l: fmt(lc), d: fmt(dc), expr: scan.tokenExpr[v.token] || null, tokVar, props, variants, tags, u: packUses(v.uses) });
}
function famOf(t) {
  if (OFF_PALETTE.test(t)) return "tailwind-default";
  if (t.startsWith("[")) return "arbitrary";
  const m = t.match(/^(peri|haze|grey|info|danger|positive|caution|sidebar)/);
  if (m) return m[1];
  if (/^(white|black|transparent|current|inherit)$/.test(t)) return "keywords";
  if (/^(destructive|success|warning|highlight)/.test(t)) return "status";
  return "semantic";
}
/* 3. Colours in code: literals, token references, expressions */
for (const [k, v] of Object.entries(scan.colors)) {
  if (v.kind === "class") continue;
  if (v.kind === "barevar") {
    const vv = L.vars[v.token];
    if (!vv || !(isColorRaw(vv.raw) || hasColorInside(vv.raw))) continue; // non-colour var (sizes, radius, motion)
    colors.push({ g: "ref", name: `var(${v.token})`, fam: "var()", l: fmt(vv.color), d: fmt(D.vars[v.token]?.color), rawL: vv.raw, rawD: D.vars[v.token]?.raw, u: packUses(v.uses) });
    continue;
  }
  if (v.kind === "varref" || v.kind === "expr") {
    const key = v.kind === "varref" ? `var|hsl(var(${v.token})${v.alpha ? " / " + v.alpha : ""})` : `expr|${v.value}`;
    const name = v.kind === "varref" ? `hsl(var(${v.token})${v.alpha ? " / " + v.alpha : ""})` : v.value;
    colors.push({ g: "ref", name, fam: v.kind === "varref" ? "hsl(var())" : "expression", l: fmt(L.items[key]?.color), d: fmt(D.items[key]?.color), dyn: !L.items[key]?.color, u: packUses(v.uses) });
    continue;
  }
  const val = v.value;
  const darkOnly = v.uses.every(([, , c]) => /\.dark/.test(c));
  const f = fmt(val);
  colors.push({ g: "literal", name: val, fam: v.kind, l: darkOnly ? null : f, d: f, fixed: true, darkOnly, tags: [v.uses.some(([fi]) => scan.files[fi].legacy) ? "Ported page" : null].filter(Boolean), u: packUses(v.uses) });
}

/* ---------- type ---------- */
const type = [];
const DYNAMIC = /^[a-zA-Z_$][\w.$]*$/;
function pxOf(val, legacy) {
  if (val == null) return null;
  val = String(val).replace(/\s*!important/, "").trim();
  let m;
  if ((m = val.match(/^calc\(\s*([\d.-]+)\s*\*\s*var\(--np-rem\)\s*\)$/))) return +(m[1] * NP_PX).toFixed(2);
  if ((m = val.match(/^([\d.]+)px$/))) return +m[1];
  if ((m = val.match(/^([\d.]+)rem$/))) return +(m[1] * ROOT_PX).toFixed(2);
  if ((m = val.match(/^([\d.]+)$/))) return +m[1];
  return null;
}
for (const [k, v] of Object.entries(scan.type)) {
  const cat = v.cat;
  if (!cat) continue;
  let label = v.label, px = null, lh = null, weight = null, family = null, ls = null, note = null, dyn = false;
  if (k.startsWith("cls|")) {
    const legacyOnly = v.uses.every(([f]) => scan.files[f].legacy);
    const r = L.items[`${legacyOnly ? "np" : "app"}|${v.cls}`] || L.items[`app|${v.cls}`] || L.items[`np|${v.cls}`];
    if (r) { px = parseFloat(r.fontSize); lh = parseFloat(r.lineHeight) || r.lineHeight; weight = r.fontWeight; family = r.fontFamily; ls = r.letterSpacing; }
    if (cat !== "size") px = cat === "leading" ? null : px;
  } else {
    let val = v.val.split(";")[0].trim();
    label = `${v.prop}: ${val}`;
    if (DYNAMIC.test(val) && !/^(inherit|normal|none|uppercase|lowercase|italic|bold|tabular-nums)$/.test(val) && !/^\d/.test(val)) { dyn = true; note = "set from a variable in code"; }
    if (cat === "size") px = pxOf(val);
    if (cat === "weight") weight = val.replace(/\s*!important/, "");
    if (cat === "family") family = val;
    if (cat === "leading") lh = val;
    if (cat === "tracking") ls = val;
  }
  type.push({ cat, key: k, label, src: k.startsWith("cls|") ? "class" : k.startsWith("css|") ? "css" : "inline", px, lh, weight, family, ls, note, dyn, u: packUses(v.uses) });
}
const combos = Object.entries(scan.combos).map(([k, v]) => {
  const r = (c) => L.items[`app|${c}`] || L.items[`np|${c}`];
  const s = v.size ? r(`text-${v.size}`) : null, w = v.weight ? r(`font-${v.weight}`) : null, fm = v.family ? r(`font-${v.family}`) : null;
  return { size: v.size, weight: v.weight, family: v.family, px: s ? parseFloat(s.fontSize) : ROOT_PX, lh: s ? parseFloat(s.lineHeight) : null, w: w ? w.fontWeight : "400 (inherited)", fam: fm ? fm.fontFamily : null, u: packUses(v.uses) };
});

/* One entry per page: routes that render the same component (e.g. /rules/create, /create/:id, /edit/:id) merge. */
const mergedRoutes = (() => {
  const byKey = new Map(), map = [];
  scan.routes.forEach((r, i) => {
    const key = r.component + '@' + r.file;
    if (!byKey.has(key)) byKey.set(key, { paths: [], component: r.component, file: r.file, idx: byKey.size });
    byKey.get(key).paths.push(r.path === '*' ? '404 · any unknown URL' : r.path);
    map[i] = byKey.get(key).idx;
  });
  return { map, routes: [...byKey.values()].map((g) => [g.paths.join('  ·  '), g.component, g.file]) };
})();
scan.files.forEach((f) => { f.pages = [...new Set(f.pages.map((p) => mergedRoutes.map[p]))]; });

const data = {
  generated: scan.generated,
  kit: res.kit, rootPx: ROOT_PX, body: L.body, bodyDark: D.body,
  bg: { l: fmt(L.vars["--background"]?.color), d: fmt(D.vars["--background"]?.color), cardL: fmt(L.vars["--card"]?.color), cardD: fmt(D.vars["--card"]?.color) },
  files: scan.files.map((f) => [f.path, f.pages, f.shell ? 1 : 0, f.surfaces]),
  routes: mergedRoutes.routes,
  ctx: ctxList, colors, type, combos,
};

const tpl = fs.readFileSync(path.join(__dirname, "template.html"), "utf8");
const out = tpl.replace("/*__DATA__*/null", JSON.stringify(data).replace(/</g, "\\u003c"));
const dest = path.join(ROOT, "public/design-inventory/colors-type-inventory.html");
fs.writeFileSync(dest, out);
fs.rmSync(path.join(ROOT, "public/__inventory"), { recursive: true, force: true }); // only needed while the browser resolves
console.log("wrote", path.relative(ROOT, dest), (out.length / 1024).toFixed(0) + " KB",
  "colours", colors.length, colors.reduce((a, c) => a + c.u.length, 0), "type", type.length, "combos", combos.length);
