// 首頁捲動跟不跟手、回到首頁會不會閃。
//   node scripts/perf-home-drift.mjs <port>
// 漂移：每格卡住 busy 毫秒，連續捲動後停手，3D 還要多久才停（settle）、最多差幾 px（lag）。
// 閃爍：捲到「找教具」→ 進單元 → 上一頁，錄影逐格看卡片之間的底色有沒有變（flash 是變了的格數）。
import { chromium } from "@playwright/test";

const [port = "3198"] = process.argv.slice(2), url = `http://localhost:${port}/`;
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
const drawn = () => window.__engines?.home?.drawn && document.querySelector(".home")?.dataset.scene === "ready";

async function drift(busy) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  await page.addInitScript(() => {
    const log = (window.__log = []), post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m, ...rest) { if (m?.type === "frame") log.push([performance.now(), m.y, scrollY]); return post.call(this, m, ...rest); };
  });
  await page.goto(url); await page.waitForFunction(drawn, null, { timeout: 30_000 }); await page.waitForTimeout(2500);
  const r = await page.evaluate((ms) => new Promise((done) => {
    const block = () => { const until = performance.now() + ms; while (performance.now() < until); requestAnimationFrame(block); };
    if (ms) requestAnimationFrame(block);
    window.__log.length = 0;
    const from = performance.now(); let stop = 0;
    const roll = () => {
      const t = performance.now() - from;
      if (t < 1500) { scrollTo({ top: t * 1.2, behavior: "instant" }); requestAnimationFrame(roll); } else { stop = performance.now(); setTimeout(() => {
        // 停手時的位置；第一次送出這個位置的時間就是 3D 停下來的時間（停手前就對齊了算 0）
        const end = window.__log.find(([, y]) => Math.abs(y - scrollY) < 1);
        done({ settle: end ? Math.max(0, Math.round(end[0] - stop)) : ">3000", lag: Math.round(Math.max(...window.__log.map(([, y, s]) => Math.abs(y - s)))) });
      }, 3000); }
    };
    requestAnimationFrame(roll);
  }), busy);
  await page.close();
  return r;
}

async function flash(slow) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } }), cdp = await page.context().newCDPSession(page);
  await page.goto(`${url}${slow > 1 ? `?slow=${slow}` : ""}`); await page.waitForFunction(drawn, null, { timeout: 30_000 }); await page.waitForTimeout(2000);
  await page.evaluate(() => document.getElementById("games").scrollIntoView({ behavior: "instant" })); await page.waitForTimeout(1200);
  await page.locator('#games a[href="/timer"]').click(); await page.waitForURL("**/timer"); await page.waitForTimeout(1500);
  const frames = [];
  cdp.on("Page.screencastFrame", ({ data, sessionId }) => { frames.push(data); void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, everyNthFrame: 1 });
  await page.goBack(); await page.waitForTimeout(3500); await cdp.send("Page.stopScreencast");
  // 島只可能從卡片之間的縫露出來：畫面最右側的直條平常是純底色，數不是底色也不是過場淡入的格
  const bad = await page.evaluate(async (list) => {
    const hits = [];
    for (const [i, data] of list.entries()) {
      const image = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob()), c = new OffscreenCanvas(image.width, image.height).getContext("2d");
      c.drawImage(image, 0, 0);
      const { data: px } = c.getImageData(Math.round(image.width * 0.965), Math.round(image.height * 0.2), Math.round(image.width * 0.03), Math.round(image.height * 0.75));
      let off = 0; for (let k = 0; k < px.length; k += 4) if (px[k + 2] - px[k] > 6 || px[k] < 150) off++;
      if (off / (px.length / 4) > 0.03) hits.push(i);
    }
    return hits;
  }, frames);
  if (process.env.DEBUG && bad.length) (await import("node:fs")).writeFileSync(process.env.DEBUG, Buffer.from(frames[bad[0]], "base64"));
  const y = await page.evaluate(() => scrollY);
  await page.close();
  return { frames: frames.length, flash: bad.length, backAt: y };
}

for (const busy of [0, 60, 120]) console.log(`漂移 每格卡 ${busy}ms`, JSON.stringify(await drift(busy)));
const slows = [1, ...Array(Number(process.env.TIMES ?? 1)).fill(4)];
for (const slow of slows) console.log(`上一頁 slow=${slow}`, JSON.stringify(await flash(slow)));
await browser.close();
