// 首頁捲動的順暢度：白板條件（主執行緒 CPU 4 倍；worker 引擎帶 ?slow=4）下用滾輪從開場一路捲到目錄，
// 量主執行緒卡多久（捲動、文字淡入淡出跟不跟手）、3D 最長一格、每格繪製次數、JS heap。
//   node scripts/perf-scroll.mjs <port> </,/home-lite?slow=4>
import { chromium } from "@playwright/test";

const [port = "3198", paths = "/,/home-lite?slow=4"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--enable-precise-memory-info"] });
for (const path of paths.split(",")) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(() => {
    window.__perf = { long: [], gaps: [], workerGaps: [], draws: 0, on: false };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__perf.on && window.__perf.long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true });
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) for (const f of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const orig = C.prototype[f]; if (!orig) continue;
      C.prototype[f] = function (...a) { if (window.__perf.on) window.__perf.glDraws = (window.__perf.glDraws ?? 0) + 1; return orig.apply(this, a); };
    }
    let prev = 0; const loop = (t) => { if (prev && window.__perf.on) window.__perf.gaps.push(t - prev); prev = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  });
  await page.goto(`http://localhost:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(5000); // 整座世界（或 three.js 版的三站玩具）都蓋好
  await page.evaluate(() => window.__engines?.home?.worker.addEventListener("message", (e) => { if (e.data.type === "stats" && window.__perf.on) { window.__perf.workerGaps.push(e.data.maxGap); window.__perf.draws = Math.max(window.__perf.draws, e.data.draws); (window.__perf.avg ??= []).push(e.data.drawsAvg); (window.__perf.shadow ??= []).push(e.data.shadowAvg); (window.__perf.seen ??= []).push(e.data.seen + "/" + e.data.live); } }));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.mouse.move(960, 540);
  await page.evaluate(() => { window.__perf.on = true; });
  const t0 = Date.now();
  // 一路捲到目錄：每 50ms 滾 120px（大約是滑鼠滾輪慢慢滾）
  const bottom = await page.evaluate(() => document.querySelector("#games").getBoundingClientRect().top + scrollY);
  for (let y = 0; y < bottom; y += 120) { await page.mouse.wheel(0, 120); await page.waitForTimeout(50); }
  await page.waitForTimeout(2000);
  const r = await page.evaluate(() => {
    const p = window.__perf, gaps = p.gaps.sort((a, b) => b - a);
    return { long: p.long.length, longMax: Math.max(0, ...p.long), mainMaxGap: Math.round(gaps[0] ?? 0), mainP95: Math.round(gaps[Math.floor(gaps.length * 0.05)] ?? 0), mainDrawsPerFrame: Math.round((p.glDraws ?? 0) / Math.max(1, p.gaps.length)), workerMax: Math.max(0, ...p.workerGaps), workerDraws: p.draws, workerDrawsAvg: p.avg ? Math.round(p.avg.reduce((a, b) => a + b, 0) / p.avg.length) : 0, workerShadowAvg: p.shadow ? Math.round(p.shadow.reduce((a, b) => a + b, 0) / p.shadow.length) : 0, seenOfLive: p.seen?.join(" "), heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576) };
  });
  console.log(path.padEnd(22), `${Math.round((Date.now() - t0) / 1000)}s`, JSON.stringify(r));
  await page.close();
}
await browser.close();
