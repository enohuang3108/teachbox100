// 遊戲進行中的效能：白板條件（主執行緒 CPU 4 倍；worker 引擎帶 ?slow=4）下打一整局（含強化彈與最後崩塌），
// 量主執行緒最長卡多久（老師按答案的反應）、3D 最長一格、每格繪製次數、JS heap。
//   node scripts/perf-play.mjs <port> </quiz/cannon?slow=4,/quiz/morris?slow=4>
import { chromium } from "@playwright/test";

const [port = "3198", paths = "/quiz/cannon?slow=4,/quiz/morris?slow=4"] = process.argv.slice(2);
const questions = Array.from({ length: 12 }, (_, i) => ({ id: `q${i}`, type: "choice", text: `題目 ${i + 1}`, options: ["正確", "錯誤"], answer: "正確", explanation: "", difficulty: "easy" }));
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--enable-precise-memory-info"] });
for (const path of paths.split(",")) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript((questions) => {
    localStorage.setItem("question-banks", JSON.stringify({ state: { banks: [{ id: "b", title: "測試", questions, off: [], updatedAt: 1 }] }, version: 0 }));
    localStorage.setItem("cannon-game", JSON.stringify({ state: { bankId: "b", cap: "hard", durability: 5, names: ["紅隊", "藍隊"], sound: false }, version: 0 }));
    // 主執行緒：長任務與 rAF 間隔；three.js 版的 3D 也畫在這裡
    window.__perf = { long: [], gaps: [] , workerGaps: [], draws: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__perf.long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true });
    // 主執行緒的 WebGL 繪製次數（three.js 版）
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) for (const f of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const orig = C.prototype[f]; if (!orig) continue;
      C.prototype[f] = function (...a) { if (window.__perf.on) window.__perf.glDraws = (window.__perf.glDraws ?? 0) + 1; return orig.apply(this, a); };
    }
    let prev = 0; const loop = (t) => { if (prev && window.__perf.on) window.__perf.gaps.push(t - prev); prev = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }, questions);
  await page.goto(`http://localhost:${port}${path}`, { waitUntil: "load" });
  await page.getByRole("dialog").waitFor({ timeout: 60000 });
  await page.waitForTimeout(2500);
  // worker 的統計（自己的引擎）
  await page.evaluate(() => window.__engines?.cannon?.worker.addEventListener("message", (e) => { if (e.data.type === "stats") { if (window.__perf.on) window.__perf.workerGaps.push(e.data.maxGap); window.__perf.draws = Math.max(window.__perf.draws, e.data.draws); } }));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "紅隊選 正確", exact: true }).waitFor({ timeout: 20000 });
  await page.waitForFunction(() => !document.querySelector('button[aria-label="紅隊選 正確"]')?.disabled, null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => { window.__perf.on = true; window.__perf.long.length = 0; });
  const t0 = Date.now();
  for (let n = 0; n < 4; n++) {
    await page.getByRole("button", { name: "紅隊選 正確", exact: true }).click({ timeout: 20000 });
    await page.waitForTimeout(n === 2 ? 7000 : 3000);
  }
  await page.waitForTimeout(2000);
  const r = await page.evaluate(() => {
    const p = window.__perf, gaps = p.gaps.sort((a, b) => b - a);
    return { long: p.long.length, longMax: Math.max(0, ...p.long), longSum: p.long.reduce((a, b) => a + b, 0), mainMaxGap: Math.round(gaps[0] ?? 0), mainP95: Math.round(gaps[Math.floor(gaps.length * 0.05)] ?? 0), mainDrawsPerFrame: Math.round((p.glDraws ?? 0) / Math.max(1, p.gaps.length)), workerMax: Math.max(0, ...p.workerGaps), workerDraws: p.draws, heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576) };
  });
  console.log(path.padEnd(28), `${Math.round((Date.now() - t0) / 1000)}s`, JSON.stringify(r));
  await page.close();
}
await browser.close();
