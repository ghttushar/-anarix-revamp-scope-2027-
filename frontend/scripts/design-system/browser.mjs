// Drives the Chrome or Edge already on this computer, headless and in a throwaway profile. No packages needed.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openBrowser() {
  const exe = CANDIDATES.find((p) => p && fs.existsSync(p));
  if (!exe) throw new Error("No Chrome or Edge found. Set BROWSER_PATH to one.");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "anarix-ds-"));
  const child = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--force-color-profile=srgb", "about:blank"], { stdio: "ignore" });

  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
  await sleep(100);
  const [port, wsPath] = fs.readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });

  let next = 0;
  const waiting = new Map();
  const listeners = new Set();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) w.no(new Error(`${w.method}: ${m.error.message}`));
      else w.ok(m.result);
    } else listeners.forEach((l) => l(m));
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    const id = ++next;
    waiting.set(id, { ok, no, method });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  return {
    /** A new page at this address, `width` x `height`, collecting console errors and warnings in `page.log`. */
    async page(url, { width = 1600, height = 2400 } = {}) {
      const { targetId } = await send("Target.createTarget", { url: "about:blank" });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const cdp = (method, params) => send(method, params, sessionId);
      const log = [];
      const listen = (m) => {
        if (m.sessionId !== sessionId) return;
        if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) log.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
        if (m.method === "Runtime.exceptionThrown") log.push(`exception: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
      };
      listeners.add(listen);
      await cdp("Runtime.enable");
      await cdp("Page.enable");
      await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
      await cdp("Page.navigate", { url });
      const evaluate = async (fn, ...args) => {
        const expression = typeof fn === "string" ? fn : `(${fn})(${args.map((a) => JSON.stringify(a)).join(",")})`;
        const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
      };
      return {
        log, cdp, evaluate,
        async until(expression, ms = 60000) {
          for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await evaluate(expression).catch(() => false)) return;
          throw new Error(`Timed out at ${url} waiting for ${expression}`);
        },
        close: () => { listeners.delete(listen); return send("Target.closeTarget", { targetId }); },
      };
    },
    async close() {
      await send("Browser.close").catch(() => undefined);
      ws.close();
      await new Promise((r) => (child.exitCode !== null ? r() : (child.once("exit", r), setTimeout(r, 5000))));
      if (child.exitCode === null) child.kill();
      for (let i = 0; i < 10; i++) {
        try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(300); }
      }
    },
  };
}

/** Runs `job` over `items`, a few at a time. */
export async function inParallel(items, count, job) {
  const queue = items.map((item, i) => [item, i]);
  const out = [];
  await Promise.all(Array.from({ length: count }, async () => {
    for (let next; (next = queue.shift()); ) out[next[1]] = await job(next[0], next[1]);
  }));
  return out;
}

/** Opens a section of the design system page and waits until every sample on it is set up. */
export async function openSection(browser, base, id, theme) {
  const page = await browser.page(`${base}/design-system/${id}?theme=${theme}`);
  await page.until("!!document.querySelector('[data-ds-ready]') && !document.querySelector('[data-ds-busy]')", 90000);
  await page.evaluate(async () => {
    document.querySelectorAll("img").forEach((i) => (i.loading = "eager"));
    await Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))), new Promise((r) => setTimeout(r, 8000))]);
    await document.fonts.ready;
    for (let i = 0; i < 3; i++) {
      document.getAnimations().forEach((a) => { try { if (a.effect?.getTiming().iterations !== Infinity) a.finish(); } catch { /* endless */ } });
      await new Promise((r) => setTimeout(r, 400));
    }
    // Ann's lines type themselves out, and only then show their buttons.
    for (let i = 0; i < 100 && document.querySelector(".st-caret"); i++) await new Promise((r) => setTimeout(r, 200));
    await new Promise((r) => setTimeout(r, 600));
    // Whatever still draws with a script isn't one of the page's animations: wait until no chart has changed for a second.
    const charts = () => [...document.querySelectorAll(".recharts-surface")].map((s) => s.innerHTML).join("");
    for (let last = charts(), still = 0, i = 0; still < 5 && i < 100; i++) {
      await new Promise((r) => setTimeout(r, 200));
      const now = charts();
      still = now === last ? still + 1 : 0;
      last = now;
    }
  });
  return page;
}
