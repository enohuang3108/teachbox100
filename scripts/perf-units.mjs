// 單元頁載入速度的前後對照。兩個 port 各跑一份正式版（next build＋next start，NEXT_DIST_DIR 分開），輪流量、取中位數。
//   RUNS=5 node scripts/perf-units.mjs 3196,3198 slow /quiz/cannon /timer
// slow：CPU 4 倍節流＋20 Mbps，模擬學校電子白板。service worker 擋掉，不然它的背景預抓會混進下載量。
// 欄位：fcp 第一個畫面、panel 設定卡出現、drawn 3D 畫出第一格（data-drawn），單位毫秒。CPU 節流模擬不了白板的 GPU。
import { chromium } from "@playwright/test";
const [portsArg = "3196,3198", mode = "fast", ...only] = process.argv.slice(2);
const PORTS = portsArg.split(",");
const slow = mode === "slow";
const PATHS = only.length ? only : [
  "/quiz/cannon", "/quiz/territory", "/quiz/morris", "/quiz/quest", "/rail-rush", "/monopoly", "/ultimate-password",
  "/draw/wheel", "/draw/gacha", "/draw/ichiban", "/draw/ladder", "/draw/dice", "/draw",
  "/memory", "/multiplication", "/clock/current-time", "/coin/introduction", "/coin/pay", "/timer", "/noise", "/scoreboard",
];
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--enable-precise-memory-info"] });
const RUNS = Number(process.env.RUNS ?? 3), WARM = process.env.WARM === "1";
const med = (a) => { const b = a.filter((v) => v >= 0).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : -1; };
const rows = [];
for (const path of PATHS) { const byPort = Object.fromEntries(PORTS.map((p) => [p, []])); for (let run = 0; run < RUNS; run++) for (const port of PORTS) { const runs = byPort[port];
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: process.env.SW === "allow" ? "allow" : "block" });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (slow) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 20, downloadThroughput: 20e6 / 8, uploadThroughput: 5e6 / 8 });
  }
  // 記下 data-drawn（3D 第一格）與設定卡出現的時間
  await page.addInitScript(() => {
    window.__t = {};
    const check = () => {
      const now = performance.now();
      if (!window.__t.drawn && document.querySelector("[data-drawn]")) window.__t.drawn = now;
      if (!window.__t.panel && document.querySelector("[role=dialog] button, main button")) window.__t.panel = now;
    };
    new MutationObserver(check).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-drawn"] });
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
  if (WARM) { await page.goto(`http://localhost:${port}${path}`, { waitUntil: "load", timeout: 120000 }); await page.waitForTimeout(3000); }
  await page.goto(`http://localhost:${port}${path}`, { waitUntil: "load", timeout: 120000 });
  await page.waitForFunction(() => window.__t.drawn, null, { timeout: slow ? 30000 : 15000, polling: 100 }).catch(() => {});
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const res = performance.getEntriesByType("resource");
    const kb = (f) => Math.round(res.filter(f).reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0) / 1024);
    return {
      fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1),
      panel: Math.round(window.__t.panel ?? -1),
      drawn: Math.round(window.__t.drawn ?? -1),
      jsKB: kb((r) => /\.js(\?|$)/.test(r.name)),
      glbKB: kb((r) => /\.(glb|gltf|bin|ktx2|webp|png|jpg|hdr|json)(\?|$)/.test(r.name) && !r.name.includes("_next/static/media")),
      allKB: kb(() => true),
      heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576),
    };
  });
  const metrics = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  runs.push({ ...m, nodes: metrics.Nodes, err: errors.length ? errors[0] : "" });
  await ctx.close();
  }
  for (const port of PORTS) { const runs = byPort[port];
  const row = { port, path, ...Object.fromEntries(Object.keys(runs[0]).map((k) => [k, k === "err" ? runs.map((r) => r.err).find(Boolean) ?? "" : med(runs.map((r) => r[k]))])) };
  rows.push(row); console.log(JSON.stringify(row)); }
}
await browser.close();
