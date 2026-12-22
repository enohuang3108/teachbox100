// 「3D 第一次出現在畫面上」的時間：錄螢幕，左側舞台區夠多取樣點變成草地綠就算（首頁看右下角跟底色的差，見 homeVisible）。
// 兩種進頁：hard（直接開網址）、nav（先開 /timer，滑鼠移到連結上 150ms 後用 Next 的 router 站內換頁，從按下算起）。
// 白板條件：主執行緒 CPU 4 倍、20 Mbps。Chrome 不能對 worker 做 CPU 節流；worker 引擎要自己在網址上帶 ?slow=4 放慢。
//   CPU=1 看本機原速（預設 4）。BASE=https://localhost:3443 經過 scripts/perf-h2.mjs 用 HTTP/2 量（跟正式站一樣；比載入順序一定要用）。
//   WAIT=2500 縮短每次錄影（毫秒，預設 6000；要比預期的出現時間長得多，沒錄到會是 -1）。
//   DEBUG=<目錄> 把錄到的每一格存成圖、印時間與顏色數（確認判斷門檻用）。
//   RUNS=5 node scripts/perf-first3d.mjs <port> </quiz/cannon?slow=4,/quiz/morris?slow=4> [hard,nav]
import { chromium } from "@playwright/test";
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";

const { PNG } = createRequire(import.meta.url)("../node_modules/.pnpm/pngjs@5.0.0/node_modules/pngjs");
const [port = "3198", paths = "/quiz/cannon", entries = "hard,nav"] = process.argv.slice(2);
const RUNS = Number(process.env.RUNS ?? 3);
const BASE = process.env.BASE ?? `http://localhost:${port}`;
const https = BASE.startsWith("https:");

// 草地：綠比紅、藍都高。頁面底（紙色）不是
const grass = ([r, g, b]) => g > r + 40 && g > b + 10;
function has3D(png) {
  let hits = 0;
  for (let gx = 1; gx <= 8; gx++) for (let gy = 3; gy <= 8; gy++) {
    const x = Math.round((gx / 10) * png.width * 0.68), y = Math.round((gy / 10) * png.height);
    const i = (y * png.width + x) * 4;
    if (grass([png.data[i], png.data[i + 1], png.data[i + 2]])) hits++;
  }
  return hits >= 4;
}

// 首頁（/、/home-lite）：草地不一定是綠的（冬天是雪），改看右下那一角跟頁面底色差多少。
// 底色取左上（只有紙色）；右下的取樣點有三成以上不是底色就算 3D 出來了
function homeVisible(png) {
  const at = (fx, fy) => { const i = (Math.round(fy * (png.height - 1)) * png.width + Math.round(fx * (png.width - 1))) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]]; };
  const bg = at(0.08, 0.2);
  let hits = 0, n = 0;
  for (let gx = 0; gx < 10; gx++) for (let gy = 0; gy < 8; gy++) {
    const c = at(0.5 + gx * 0.05, 0.3 + gy * 0.09); n++;
    if (Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > 24) hits++;
  }
  return hits / n >= 0.3;
}

// 打怪闖關的草偏黃、抽籤島是米色與紅色、認識新臺幣是暗牆與金框、其他教學單元的地跟著季節變（冬天是雪），都不夠綠；改算取樣點有幾種顏色：只清成天空色的第一格、紙色頁面都只有一兩種
const shades = (png) => {
  const seen = new Map();
  for (let gx = 1; gx <= 12; gx++) for (let gy = 3; gy <= 9; gy++) {
    const i = (Math.round((gy / 10) * png.height) * png.width + Math.round((gx / 13) * png.width * 0.66)) * 4;
    const key = [0, 1, 2].map((k) => png.data[i + k] >> 5).join(); seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return [...seen.values()].filter((n) => n >= 3).length;
};
const byShades = (path) => /^\/(quiz\/quest|draw|coin|clock|multiplication|noise)/.test(path);
// 計算金錢畫面大半是雪地和米色的布，全部到齊也只有 4 種；3 種就是地面、布與錢都在了
const least = (path) => (path.startsWith("/coin/value") ? 3 : 4);
const visible = (path) => (isHome(path) ? homeVisible : byShades(path) ? (png) => shades(png) >= least(path) : has3D);
const isHome = (path) => /^\/(home-lite)?(\?|$)/.test(path);

async function measure(browser, path, entry) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: "block" });
  const page = await context.newPage();
  // 首頁的靜態圖不算：擋掉，量的是 3D 自己出來的時間
  if (isHome(path)) await context.route(/\/images\/home\//, (route) => route.abort());
  const cdp = await context.newCDPSession(page);
  const throttle = async () => {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.CPU ?? 4) });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 20, downloadThroughput: 20e6 / 8, uploadThroughput: 5e6 / 8 });
  };
  const base = BASE;
  if (entry === "nav") {
    await page.goto(`${base}/timer`, { waitUntil: "load" });
    await page.waitForTimeout(3000);
  }
  await throttle();
  const frames = [];
  cdp.on("Page.screencastFrame", (f) => {
    frames.push(f);
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "png", maxWidth: 480, maxHeight: 270, everyNthFrame: 1 });
  let start;
  if (entry === "hard") {
    start = Date.now();
    await page.goto(`${base}${path}`, { waitUntil: "load" });
  } else {
    // 像真的點連結：滑鼠先移上去，約 150ms 後按下（Next 與自己引擎的預熱都靠這個）
    await page.evaluate((href) => {
      const a = document.createElement("a"); a.href = href; a.textContent = "go"; document.body.append(a);
      a.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    }, path);
    await page.waitForTimeout(150);
    start = Date.now();
    await page.evaluate((href) => window.next.router.push(href), path);
    await page.waitForURL(`**${path.split("?")[0]}*`, { timeout: 60000 });
  }
  await page.waitForTimeout(Number(process.env.WAIT ?? 6000));
  await cdp.send("Page.stopScreencast");
  let first = -1;
  if (process.env.DEBUG) frames.forEach((f, i) => { const b = Buffer.from(f.data, "base64"); console.log(Math.round(f.metadata.timestamp * 1000 - start), shades(PNG.sync.read(b))); writeFileSync(`${process.env.DEBUG}/${entry}-${String(i).padStart(3, "0")}.png`, b); });
  for (const f of frames) {
    if (visible(path)(PNG.sync.read(Buffer.from(f.data, "base64")))) {
      first = Math.round(f.metadata.timestamp * 1000 - start);
      break;
    }
  }
  await context.close();
  return first;
}

// 指定信任這張自簽憑證，不要只「忽略憑證錯誤」：Chrome 不快取憑證有錯的回應，worker 會再下載一次場景檔，量到的不是正式站的樣子
const spki = () => execSync(`openssl x509 -in "${tmpdir()}/teachbox-perf-h2/cert.pem" -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64`).toString().trim();
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", ...(https ? [`--ignore-certificate-errors-spki-list=${spki()}`] : [])] });
const out = {};
for (let run = 0; run < RUNS; run++)
  for (const path of paths.split(","))
    for (const entry of entries.split(",")) (out[`${path} ${entry}`] ??= []).push(await measure(browser, path, entry));
await browser.close();
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const [k, v] of Object.entries(out)) console.log(`${k.padEnd(34)} 3D 出現 中位數 ${med(v)} ms  ${JSON.stringify(v)}`);
