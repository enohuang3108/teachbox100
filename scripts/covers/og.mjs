#!/usr/bin/env node
/**
 * 貼到 LINE、FB 的預覽圖（1200×630 jpg，LINE 不一定認得 webp）：左邊名稱、右邊 cutout/ 的 3D 封面。
 *   node scripts/covers/og.mjs [key…]                     換掉 public/images/og/
 *   node scripts/covers/og.mjs --out /tmp/og [key…]       先拍到別的地方看
 * 新單元拍好封面（shoot.mjs）之後跑。名稱、副標從 app/pages.config.ts 拿
 */
import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hubs, pages } from "../../app/pages.config.ts";

const args = process.argv.slice(2), out = args[0] === "--out" ? args.splice(0, 2)[1] : "public/images/og";
const cutout = (src) => src.replace("/covers/warm/", "/covers/cutout/");
const cards = {
  ...Object.fromEntries(Object.entries({ ...pages, ...hubs }).map(([key, p]) => [key, { title: p.title, line: p.slogan, image: p.illustrationSrc ?? cutout(p.imageSrc) }])),
  // 分類頁沒有自己的 3D 封面，借一個單元的
  draw: { title: hubs.draw.title, line: hubs.draw.slogan, image: cutout(pages.gacha.imageSrc) },
  // 首頁跟開場同一座島；題庫代碼的連結
  home: { title: "TeachBox100", line: "課堂小遊戲、教具和計時器，打開就能用", image: "/images/home/corner.webp", wide: true },
  bank: { title: "共享題庫", line: "老師分享了一份題庫給你", image: "/images/covers/cutout/question-bank.webp" },
};
mkdirSync(out, { recursive: true });
const FONT = readFileSync("node_modules/@fontsource-variable/chiron-goround-tc/index.css", "utf8").replaceAll("./files/", "/files/");
const html = ({ title, line, image, wide }) => {
  // 名稱一行放進左欄，不壓到圖：長的就小一點
  const size = wide ? 76 : Math.min(132, Math.floor(468 / title.length));
  return `<!doctype html><meta charset="utf-8"><style>${FONT}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#f8f3e8;color:#020d15;font-family:"Chiron GoRound TC Variable"}
.pic{position:absolute;${wide ? "right:0;bottom:0;height:630px" : "right:12px;top:72px;width:648px"}}
.mark{position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:16px;font-size:30px;font-weight:800}
.mark img{width:84px}
.text{position:absolute;left:64px;bottom:76px;width:${wide ? 500 : 480}px}
h1{font-size:${size}px;white-space:nowrap;font-weight:900;line-height:1.15;letter-spacing:.01em}
p{margin-top:20px;font-size:32px;font-weight:600;line-height:1.5;color:#3d4650;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
</style><img class="pic" src="${image}"><div class="mark"><img src="/icons/logo-192.webp">${wide ? "" : "TeachBox100"}</div><div class="text"><h1>${title}</h1><p>${line}</p></div>`;
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  let card;
  await page.route("http://og.test/**", (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    if (path === "/") return route.fulfill({ contentType: "text/html", body: html(card) });
    const file = path.startsWith("/files/") ? `node_modules/@fontsource-variable/chiron-goround-tc${path}` : `public${path}`;
    if (!existsSync(file)) throw new Error(`沒有 ${file}`);
    return route.fulfill({ body: readFileSync(file) });
  });
  for (const key of args.length ? args : Object.keys(cards)) {
    card = cards[key];
    await page.goto("http://og.test/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const bytes = await page.screenshot({ type: "jpeg", quality: 86 });
    writeFileSync(`${out}/${key}.jpg`, bytes);
    console.log(`${out}/${key}.jpg ${Math.round(bytes.length / 1024)} KB`);
  }
} finally {
  await browser.close();
}
