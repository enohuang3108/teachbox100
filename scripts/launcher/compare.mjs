// three.js 版與自己引擎的版本在同一個時間點截圖，用來比對畫面。時鐘是假的：主執行緒與 worker 的 performance.now、
// requestAnimationFrame 都停住，由 go() 一起往前走；長的 setTimeout 跟著走；Math.random 固定種子。
// 只在 dev server 可靠（正式版打包後有動畫的畫布會是空白，原因未查；正式版用真實時鐘看）。
//
// 每個單元自己寫一份場景檔（放暫存目錄就好），兩版各跑一次，再比：
//   import { run, go, settle } from "<repo>/scripts/launcher/compare.mjs";
//   await run({ engine: "morris", stage: "[data-morris-board] canvas, #morris-lite-canvas" }, {
//     start: async (open, shot) => {
//       const page = await open({ local: { "morris-game": {...} } });
//       await page.getByRole("button", { name: "開始比賽" }).click(); await settle(page);
//       await go(page, 500); await shot(page, "start-0500", { canvas: true });
//     },
//   });
//   node scenes.mjs a http://localhost:3212/three/morris && node scenes.mjs b http://localhost:3212/quiz/morris
//   python3 scripts/launcher/compare.py a b out        左 three.js、右自己的引擎，印出像素差
// 一次的步長不要超過 40ms：45ms 以上兩版都會以為掉格、降畫質，看起來像相位差。
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

/** 插在 worker 程式碼前面：時間由頁面的 tick 用 BroadcastChannel 推。小 worker（first-frame.ts）與引擎程式在同一個 worker 裡各帶一份，只裝一次 */
const WORKER_CLOCK = `if(!self.__clock){self.__clock=1;let T=1000;const real=requestAnimationFrame.bind(self),q=new Map;let id=0;
Object.defineProperty(performance,'now',{value:()=>T});self.requestAnimationFrame=cb=>{q.set(++id,cb);return id};self.cancelAnimationFrame=i=>q.delete(i);
let seed=7;Math.random=()=>(seed=(seed*16807)%2147483647)/2147483647;
const bc=new BroadcastChannel('vclock');bc.onmessage=({data:{to,n}})=>real(()=>{T=to;const a=[...q.values()];q.clear();a.forEach(f=>f(T));real(()=>bc.postMessage({ack:n}))});}\n`;

function install({ clock, local, session, noOffscreen }) {
  let T = 1000, id = 0, n = 0, timerId = 1e9, seed = 7;
  const real = requestAnimationFrame.bind(window), frames = new Map(), timers = new Map(), acks = new Map();
  Object.defineProperty(performance, "now", { value: () => T });
  Object.defineProperty(performance, "timeOrigin", { value: 20 }); // 抽籤扭蛋的球用它當種子
  window.requestAnimationFrame = (f) => { frames.set(++id, f); return id; };
  window.cancelAnimationFrame = (i) => frames.delete(i);
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  window.__seed = (next) => { seed = next; };
  // 短的計時器照真的時間（React、框架自己用的），長的是演出，跟著假時鐘；載入完（__hold）才接管
  const set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window);
  window.setTimeout = (f, ms = 0, ...args) => {
    if (!window.__hold || !(ms >= 200) || typeof f !== "function") return set(f, ms, ...args);
    timers.set(++timerId, { at: T + ms, f, args });
    return timerId;
  };
  window.clearTimeout = (i) => { if (!timers.delete(i)) clear(i); };
  const RealBlob = Blob;
  window.Blob = class extends RealBlob { constructor(parts, o) { super(o?.type === "text/javascript" && typeof parts?.[0] === "string" ? [clock, ...parts] : parts, o); } };
  const bc = new BroadcastChannel("vclock");
  bc.onmessage = ({ data }) => { acks.get(data.ack)?.(); acks.delete(data.ack); };
  window.__tick = async (dt) => {
    const to = T + dt, k = ++n, hasWorker = window.__engines && Object.keys(window.__engines).length;
    const ack = hasWorker ? new Promise((done) => { acks.set(k, done); set(() => { if (acks.delete(k)) { window.__late = (window.__late ?? 0) + 1; done(); } }, 1500); bc.postMessage({ to, n: k }); }) : null;
    await new Promise((done) => real(() => {
      T = to;
      for (const [i, t] of [...timers]) if (t.at <= T) { timers.delete(i); t.f(...t.args); }
      const list = [...frames.values()]; frames.clear();
      for (const f of list) try { f(T); } catch (error) { console.error(error); }
      set(done, 0);
    }));
    await ack;
  };
  if (noOffscreen) delete HTMLCanvasElement.prototype.transferControlToOffscreen;
  if (sessionStorage.getItem("__seeded")) return; // 重新整理時留著頁面自己存的
  sessionStorage.setItem("__seeded", "1");
  for (const [k, v] of Object.entries(local ?? {})) localStorage.setItem(k, JSON.stringify(v));
  for (const [k, v] of Object.entries(session ?? {})) sessionStorage.setItem(k, JSON.stringify(v));
}

/** 不走時間，讓 React 與 worker 的訊息都到、重畫。題目框高度這類晚一格才到的更新，每一步後都 settle 才不會差一格 */
export async function settle(page, times = 4) {
  for (let i = 0; i < times; i++) { await page.evaluate(() => window.__tick(0)); await page.waitForTimeout(30); }
}
/** 往前走 ms 毫秒 */
export async function go(page, ms, step = 40) {
  for (let t = 0; t < ms; t += Math.min(step, 40)) await page.evaluate((dt) => window.__tick(dt), Math.min(step, 40, ms - t));
  await settle(page, 2);
}

/**
 * engine：lite-units.json 的名字；stage：只截畫布時要露出來的選擇器（兩版都寫；背景色在畫布外框上時連外框一起）
 * whenDrawn：不等場景收齊（城堡戰的 worker 不回報 complete）
 * ready：除了 3D 畫好，還要等哪個選擇器出現
 * 命令列：node 你的檔.mjs <輸出目錄> <網址> [只跑哪幾個場景，逗號分開]
 */
export async function run({ engine, stage, ready, whenDrawn = false }, scenes) {
  const [, , out, url, only] = process.argv;
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--mute-audio"] });
  const open = async ({ path = "", size = [1280, 800], dpr = 1, still = false, local, session, noOffscreen } = {}) => {
    const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: dpr, reducedMotion: still ? "reduce" : "no-preference", serviceWorkers: "block" });
    const page = await context.newPage();
    page.on("pageerror", (error) => console.log("pageerror", error.message.slice(0, 300)));
    await page.addInitScript(install, { clock: WORKER_CLOCK, local, session, noOffscreen });
    await page.goto(url + path, { waitUntil: "domcontentloaded", timeout: 120_000 });
    const until = Date.now() + 60_000;
    for (;;) {
      await page.evaluate(() => window.__tick(0)).catch(() => {});
      const ok = await page.evaluate(({ engine, ready, whenDrawn }) => {
        const e = window.__engines?.[engine];
        return (e ? e.complete || e.failed || (whenDrawn && e.drawn) : !!document.querySelector("canvas[data-drawn]")) && (!ready || !!document.querySelector(ready));
      }, { engine, ready, whenDrawn }).catch(() => false);
      if (ok) break;
      if (Date.now() > until) throw new Error(`載入逾時 ${url + path}`);
      await page.waitForTimeout(30);
    }
    // 引擎沒起來就停：兩版都拍到空白，比出來會是「完全一樣」
    if (!noOffscreen && await page.evaluate((engine) => window.__engines?.[engine]?.failed, engine)) throw new Error(`${engine} 的引擎沒有啟動，拍到的會是空白`);
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.evaluate(() => { window.__hold = true; });
    await page.waitForTimeout(500);
    await settle(page);
    return page;
  };
  /** canvas：只留 3D；outline：按鈕加紅框，看點擊位置 */
  const shot = async (page, name, { canvas = false, outline = false } = {}) => {
    const css = `nextjs-portal{display:none!important}${canvas ? `body *{visibility:hidden!important} ${stage}{visibility:visible!important}` : ""}${outline ? "button{outline:2px solid red!important;outline-offset:0!important}" : ""}`;
    const tag = await page.addStyleTag({ content: css });
    await settle(page, 1);
    await page.screenshot({ path: `${out}/${name}.png`, animations: "disabled" });
    await tag.evaluate((el) => el.remove());
  };
  for (const name of only ? only.split(",") : Object.keys(scenes)) {
    const from = Date.now();
    try { await scenes[name](open, shot); console.log(name, `${Math.round((Date.now() - from) / 1000)}s`); }
    catch (error) { console.log(name, "失敗", error.message.slice(0, 400)); process.exitCode = 1; }
    const late = await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p) => p.evaluate(() => window.__late ?? 0).catch(() => 0)));
    if (late.some(Boolean)) console.log(name, "worker 有幾格沒跟上，這幾張不能信：", late.join());
    for (const c of browser.contexts()) await c.close();
  }
  await browser.close();
}
