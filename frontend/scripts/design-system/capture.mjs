// Runs inside the design system page (build.mjs sends it there). Returns the section as plain HTML plus the CSS rules it uses.
export async function capture() {
  const article = document.querySelector("[data-ds-section]");
  const main = document.querySelector("main");

  /* ---------- CSS: every rule on the page, and which of them this section needs ---------- */
  const STATE = "hover|focus-visible|focus-within|focus|active|visited|target|autofill|-webkit-autofill|placeholder-shown|user-invalid|popover-open";
  // A selector as it stands at rest: states and pseudo-elements out, and "*" where one stood alone (":hover > a" -> "* > a").
  const bare = (_, ...rest) => { const all = rest.at(-1), at = rest.at(-2); return !at || /[\s>+~,(]/.test(all[at - 1]) ? "*" : ""; };
  const strip = (sel) => sel
    .replace(new RegExp(`:not\\([^()]*:(${STATE})(?![\\w-])[^()]*\\)`, "g"), bare) // ":not(:hover)" is true at rest
    .replace(/::[\w-]+(\([^)]*\))?/g, bare)
    .replace(new RegExp(`(?<!\\\\):(${STATE}|before|after|first-line|first-letter)(?![\\w-])`, "g"), bare);
  const cache = new Map();
  const matches = (sel) => {
    const s = strip(sel);
    if (!cache.has(s)) {
      let hit = true;
      try { hit = !!(document.documentElement.matches(s) || document.body.matches(s) || main.parentElement.matches(s) || main.matches(s) || main.querySelector(s)); } catch { /* keep what can't be tested */ }
      cache.set(s, hit);
    }
    return cache.get(s);
  };
  const split = (sel) => { // top-level commas only
    const out = []; let depth = 0, from = 0;
    for (let i = 0; i < sel.length; i++) {
      if ("([".includes(sel[i])) depth++;
      else if (")]".includes(sel[i])) depth--;
      else if (sel[i] === "," && !depth) { out.push(sel.slice(from, i)); from = i + 1; }
    }
    return [...out, sel.slice(from)];
  };
  const rules = [];
  const imports = [];
  const ids = new Set();
  const walk = (list, wrap, base) => {
    for (const r of list) {
      if (r instanceof CSSImportRule) { imports.push(r.href); continue; }
      if (r instanceof CSSStyleRule) {
        const used = split(r.selectorText).some(matches);
        if (used) for (const m of r.selectorText.matchAll(/#([\w-]+)/g)) ids.add(m[1]);
        rules.push([wrap, r.cssText, used ? 1 : 0, base]);
      } else if (r instanceof CSSKeyframesRule) rules.push([wrap, r.cssText, r.name, base]);
      else if (r instanceof CSSFontFaceRule) rules.push([wrap, r.cssText, `font:${r.style.getPropertyValue("font-family").replace(/["']/g, "")}`, base]);
      else if (r instanceof CSSMediaRule) walk(r.cssRules, [...wrap, `@media ${r.conditionText}`], base);
      else if (r instanceof CSSSupportsRule) { if (CSS.supports(r.conditionText)) walk(r.cssRules, wrap, base); }
      else if (r.cssRules) walk(r.cssRules, [...wrap, r.cssText.slice(0, r.cssText.indexOf("{")).trim()], base);
      else rules.push([wrap, r.cssText, 1, base]);
    }
  };
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    if (sheet.ownerNode && article.contains(sheet.ownerNode)) continue; // stays inside the section
    let list;
    try { list = sheet.cssRules; } catch { if (sheet.href) imports.push(sheet.href); continue; }
    walk(list, [], sheet.href ?? location.href);
  }

  /* ---------- pictures become data URIs, at twice the size they're shown ---------- */
  const pictures = new Map();
  const picture = async (src, w, h) => {
    if (!src) return src;
    const key = `${src}|${w}`;
    if (pictures.has(key)) return pictures.get(key);
    let out = src;
    try {
      const blob = await (await fetch(src)).blob();
      if (blob.type.includes("svg")) {
        const text = await blob.text();
        out = `data:image/svg+xml,${encodeURIComponent(text.replace(/\s+/g, " ")).replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/")}`.replace(/"/g, "'");
      } else {
        const bitmap = await createImageBitmap(blob);
        const scale = Math.min(1, (2 * Math.max(w || 1, 1)) / bitmap.width || 1);
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(bitmap.width * scale));
        c.height = Math.max(1, Math.round(bitmap.height * scale));
        c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
        out = c.toDataURL("image/webp", 0.85);
      }
    } catch { /* keep the address */ }
    pictures.set(key, out);
    return out;
  };

  /* ---------- the section itself ---------- */
  const copy = article.cloneNode(true);
  const live = [article, ...article.querySelectorAll("*")];
  const still = [copy, ...copy.querySelectorAll("*")];
  const drop = [];
  const problems = [];
  for (let i = 0; i < live.length; i++) {
    const a = live[i], b = still[i];
    if (a instanceof HTMLIFrameElement || a instanceof HTMLScriptElement || a.hasAttribute("data-ds-chrome")) { drop.push(b); continue; }
    if (a instanceof HTMLCanvasElement) {
      const img = document.createElement("img");
      const box = getComputedStyle(a);
      for (const at of b.attributes) if (!["width", "height"].includes(at.name)) img.setAttribute(at.name, at.value);
      img.alt = "";
      img.style.width = box.width; img.style.height = box.height;
      try { img.src = a.toDataURL("image/webp", 0.9); } catch { problems.push("a canvas could not be read"); }
      b.replaceWith(img);
      continue;
    }
    if (a instanceof HTMLImageElement) {
      b.setAttribute("src", await picture(a.currentSrc || a.src, a.clientWidth, a.clientHeight));
      b.removeAttribute("srcset"); b.removeAttribute("loading");
    }
    if (a instanceof SVGImageElement) {
      const href = a.getAttribute("href") ?? a.getAttribute("xlink:href");
      if (href) { b.removeAttribute("xlink:href"); b.setAttribute("href", await picture(new URL(href, location.href).href, a.getBoundingClientRect().width)); }
    }
    if (a instanceof HTMLInputElement) {
      if (a.type === "checkbox" || a.type === "radio") b.toggleAttribute("checked", a.checked);
      else if (a.type !== "file") b.setAttribute("value", a.value);
    }
    if (a instanceof HTMLTextAreaElement) b.textContent = a.value;
    if (a instanceof HTMLOptionElement) b.toggleAttribute("selected", a.selected);
    if (a.scrollTop > 1 || a.scrollLeft > 1) b.setAttribute("data-scroll", `${Math.round(a.scrollLeft)},${Math.round(a.scrollTop)}`);
    const bg = a.style?.backgroundImage;
    if (bg && /url\(["']?(?!data:|#)/.test(bg)) {
      const src = bg.match(/url\(["']?([^"')]+)/)[1];
      b.style.backgroundImage = `url("${await picture(new URL(src, location.href).href, a.clientWidth)}")`;
    }
  }
  drop.forEach((n) => n.remove());

  // ids: keep only the ones something points at
  const wanted = new Set(ids);
  copy.querySelectorAll("*").forEach((n) => {
    for (const at of n.attributes) {
      for (const m of at.value.matchAll(/url\(["']?#([^"')]+)/g)) wanted.add(m[1]);
      if ((at.name === "href" || at.name === "xlink:href") && at.value.startsWith("#")) wanted.add(at.value.slice(1));
    }
  });
  copy.querySelectorAll("*").forEach((n) => {
    if (n.id && !wanted.has(n.id)) n.removeAttribute("id");
    ["aria-controls", "aria-labelledby", "aria-describedby", "aria-activedescendant", "for", "data-radix-collection-item", "autofocus"].forEach((x) => n.removeAttribute(x));
    if (n.getAttribute("style") === "") n.removeAttribute("style");
    if (n.tagName === "A") n.removeAttribute("href"); // nothing to go to from a file
  });

  const fonts = new Set();
  [document.body, ...main.querySelectorAll("*")].forEach((n) => getComputedStyle(n).fontFamily.split(",").forEach((f) => fonts.add(f.trim().replace(/["']/g, ""))));
  const header = main.querySelector("header").cloneNode(true);
  header.querySelectorAll("img").forEach((n) => problems.push(`the header has an image: ${n.src}`));
  const attrs = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));
  const headline = copy.querySelector("header");
  const groups = [...copy.querySelectorAll("[data-ds-group]")];
  const inGroups = groups.reduce((n, g) => n + g.textContent.length, headline.textContent.length);
  if (inGroups !== copy.textContent.length) problems.push("something on this section is outside its groups");
  return {
    id: article.dataset.dsSection,
    title: headline.querySelector("h2").textContent,
    intro: headline.outerHTML,
    groups: groups.map((g) => ({ title: g.dataset.dsGroup, html: g.outerHTML })),
    cssIds: [...ids],
    rules, imports: [...new Set(imports)], fonts: [...fonts], problems,
    page: { html: attrs(document.documentElement), body: attrs(document.body), wrap: main.parentElement.className, main: main.className, article: article.className, header: header.outerHTML },
  };
}
