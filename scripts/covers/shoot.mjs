#!/usr/bin/env node
/**
 * 拍單元封面（去背 4:3 webp）：首頁的「找教具」與「?」說明用的圖。不用開 dev server。
 *   node scripts/covers/shoot.mjs [單元 key…]                       直接換掉 public/images/covers/cutout/
 *   node scripts/covers/shoot.mjs --out /tmp/covers [單元 key…]     先拍到別的地方看
 */
import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { esbuild } from "../launcher/esbuild.mjs";

const args = process.argv.slice(2), out = args[0] === "--out" ? args.splice(0, 2)[1] : "public/images/covers/cutout", only = args;
/** 檔名跟單元 key 不同的，照 app/pages.config.ts 的 imageSrc */
const FILES = { wheel: "wheel-v2", "coin-introduction": "coin-introduction-v2" };
/** 不是 4:3 的（用在哪裡就照那裡的版面拍） */
const SIZES = { "new-games": { width: 960, height: 960, fill: [0.9, 0.78], floor: 0.11 } };
mkdirSync(out, { recursive: true });
const { outputFiles } = await esbuild.build({ entryPoints: ["scripts/covers/studio.js"], bundle: true, format: "esm", target: "es2022", write: false, loader: { ".webp": "dataurl" }, tsconfig: "tsconfig.json", define: { "process.env.NODE_ENV": '"production"' } });
// 兩份單元的小字型：數字與常用字在 first，其餘介面用字在 unit-text
const FONT = [["TeachBox Unit", "/fonts/unit/first.woff2"], ["TeachBox Unit Text", "/unit-text.woff2"]].map(([name, url]) => `@font-face{font-family:"${name}";src:url("${url}") format("woff2");font-weight:200 900}`).join("");
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
try {
  // 三個分頁一起拍
  const pages = await Promise.all([studio(), studio(), studio()]), queue = only.length ? [...only] : await pages[0].evaluate(() => window.covers.keys);
  await Promise.all(pages.map(async (page) => {
    for (let key; (key = queue.shift()); ) {
      const bytes = Buffer.from((await page.evaluate(([k, size]) => window.covers.shoot(k, size), [key, SIZES[key]])).split(",")[1], "base64"), file = `${out}/${FILES[key] ?? key}.webp`;
      writeFileSync(file, bytes); console.log(`${file} ${Math.round(bytes.length / 1024)} KB`);
    }
  }));
} finally {
  await browser.close();
}

async function studio() {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => m.type() === "error" && console.error(m.text()));
  await page.route("http://covers.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><style>${FONT}</style><script type="module" src="/main.js"></script>` });
    if (path === "/main.js") return route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text });
    if (path === "/unit-text.woff2") return route.fulfill({ body: readFileSync("components/templates/generated/unit-text.woff2") });
    return existsSync(`public${path}`) ? route.fulfill({ body: readFileSync(`public${path}`) }) : route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://covers.test/");
  await page.waitForFunction(() => window.covers);
  return page;
}
