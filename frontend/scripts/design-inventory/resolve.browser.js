/* Colour + type inventory, step 2 (run in the browser console on any app page, with receive.cjs running).
   Resolves every colour class, colour expression, type class and CSS variable from scan.cjs in light and dark mode,
   exactly as the running app renders them, and posts the result to http://localhost:5199. */
(async () => {
  const L = await (await fetch("/__inventory/resolve-list.json?" + Date.now())).json();
  const html = document.documentElement;
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-9999px;top:0;visibility:hidden";
  const np = document.createElement("div"); np.className = "np-scope"; host.appendChild(np);
  document.body.appendChild(host);
  const PROP = { bg: "backgroundColor", text: "color", border: "borderTopColor", "border-x": "borderLeftColor", "border-y": "borderTopColor", "border-t": "borderTopColor", "border-r": "borderRightColor", "border-b": "borderBottomColor", "border-l": "borderLeftColor", "border-s": "borderInlineStartColor", "border-e": "borderInlineEndColor", outline: "outlineColor", fill: "fill", stroke: "stroke", accent: "accentColor", caret: "caretColor", decoration: "textDecorationColor" };
  const VARP = { ring: "--tw-ring-color", "ring-offset": "--tw-ring-offset-color", shadow: "--tw-shadow-color", from: "--tw-gradient-from", via: "--tw-gradient-via", to: "--tw-gradient-to" };
  const SENT = "rgb(1, 2, 3)"; // an invalid colour inherits this, so it reads as "unresolved"
  const wrapA = document.createElement("span"); wrapA.style.color = SENT; host.appendChild(wrapA);
  const wrapN = document.createElement("span"); wrapN.style.color = SENT; np.appendChild(wrapN);
  const probeA = document.createElement("i"), probeN = document.createElement("i");
  wrapA.appendChild(probeA); wrapN.appendChild(probeN);
  const toColor = (expr, legacy) => { const p = legacy ? probeN : probeA; p.style.color = ""; p.style.color = expr; const c = getComputedStyle(p).color; return c === SENT ? null : c; };
  const blankEl = (parent) => { const e = document.createElement("div"); parent.appendChild(e); return e; };

  function resolveOne(item) {
    const i = item.indexOf("|"), ctx = item.slice(0, i), util = item.slice(i + 1), parent = ctx === "np" ? np : host;
    if (ctx === "var" || ctx === "expr") return { color: toColor(util) };
    const e = blankEl(parent); e.className = util;
    const cs = getComputedStyle(e); let r = {};
    const m = util.match(/^(bg|text|border(?:-[xytrblse])?|ring-offset|ring|fill|stroke|from|via|to|shadow|outline|divide|placeholder|accent|caret|decoration)-(.+)$/);
    const isType = /^(text-(2xs|caption|xs|sm|base|lg|xl|\dxl|\[[\d.]+(px|rem|em)\]|\[(calc|clamp)[^\]]*\]))$|^font-|^leading-|^tracking-/.test(util);
    if (isType) { r = { fontSize: cs.fontSize, lineHeight: cs.lineHeight, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily, letterSpacing: cs.letterSpacing }; e.remove(); return r; }
    if (m) {
      const p = m[1];
      if (PROP[p]) { if (p.startsWith("border")) e.style.borderStyle = "solid"; if (p === "outline") e.style.outlineStyle = "solid"; r.color = getComputedStyle(e)[PROP[p]]; }
      else if (VARP[p]) r.color = cs.getPropertyValue(VARP[p]).trim() || null;
      else if (p === "divide") { blankEl(e); const b = blankEl(e); b.style.borderTopStyle = "solid"; r.color = getComputedStyle(b).borderTopColor; }
      else if (p === "placeholder") { const inp = document.createElement("input"); inp.className = util; parent.appendChild(inp); r.color = getComputedStyle(inp, "::placeholder").color; inp.remove(); }
      // A class only ever used behind a variant (hover:, dark:) isn't generated bare: resolve its token instead.
      const base = blankEl(parent), bcs = getComputedStyle(base);
      const def = { bg: bcs.backgroundColor, text: bcs.color }[p];
      if (!r.color || (def !== undefined && r.color === def && !/transparent|inherit|current/.test(m[2]))) {
        const [tok, op] = m[2].split("/");
        let ex = L.tokenExpr[tok];
        if (ex) {
          if (op) { const a = op.startsWith("[") ? op.slice(1, -1) : op / 100; ex = ex.includes(" / ") ? ex.replace(/\/ (var\([^)]+\))\)$/, `/ calc($1 * ${a}))`) : ex.replace(/\)\)$/, `) / ${a})`); }
          r.color = toColor(ex, ctx === "np"); r.viaToken = true;
        } else if (/^\[/.test(tok)) { r.color = toColor(tok.slice(1, -1).replace(/_/g, " "), ctx === "np"); r.viaToken = true; }
      }
      base.remove();
    }
    e.remove(); return r;
  }
  function varVals() {
    const o = {}, cs = getComputedStyle(host), ncs = getComputedStyle(np);
    for (const v of L.vars) {
      const raw = cs.getPropertyValue(v).trim(), rawNp = ncs.getPropertyValue(v).trim();
      o[v] = { raw, rawNp: rawNp !== raw ? rawNp : undefined, color: raw ? toColor(`hsl(var(${v}))`) || toColor(`var(${v})`) : null };
    }
    return o;
  }
  const heading = () => { const h = document.createElement("h2"); host.appendChild(h); const c = getComputedStyle(h); const o = { fontFamily: c.fontFamily, fontWeight: c.fontWeight, fontSize: c.fontSize }; h.remove(); return o; };
  const run = () => {
    const b = getComputedStyle(document.body);
    return { items: Object.fromEntries(L.items.map((i) => [i, resolveOne(i)])), vars: varVals(), root: getComputedStyle(html).fontSize,
      body: { fontSize: b.fontSize, fontFamily: b.fontFamily, lineHeight: b.lineHeight, color: b.color, bg: b.backgroundColor, h: heading() } };
  };
  const wasDark = html.classList.contains("dark");
  html.classList.remove("dark"); html.classList.add("light"); await new Promise((r) => setTimeout(r, 50));
  const light = run();
  html.classList.remove("light"); html.classList.add("dark"); await new Promise((r) => setTimeout(r, 50));
  const dark = run();
  html.classList.remove("dark", "light"); html.classList.add(wasDark ? "dark" : "light");
  host.remove();
  const res = await fetch("http://localhost:5199", { method: "POST", body: JSON.stringify({ light, dark, kit: html.getAttribute("data-kit") }) });
  console.log(await res.text());
})();
