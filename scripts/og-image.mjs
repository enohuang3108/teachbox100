#!/usr/bin/env node
/**
 * 貼連結時的分享縮圖（1200×630），存成各路由的 opengraph-image.jpg 與 .alt.txt。
 *   node scripts/og-image.mjs                    全部單元與分類頁（去背封面＋單元名，不用開 server）
 *   node scripts/og-image.mjs quiz-cannon draw   只做這幾個
 *   node scripts/og-image.mjs home               首頁：場景從 dev server 拿，或用 --base https://beta.teachbox100.com
 *   node scripts/og-image.mjs bank               題庫代碼的連結（public/images/og/bank.jpg）
 *   … --out /tmp/og                              先拍到別的地方看
 * 新增單元、改單元名稱、標語或封面，都要重跑那一個。
 */
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { esbuild } from "./launcher/esbuild.mjs";

const argv = process.argv.slice(2);
const arg = (name, fallback) => { const i = argv.indexOf(name); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
const out = arg("--out"), base = arg("--base", "http://localhost:3100"), theme = arg("--theme", "summer");

const { outputFiles } = await esbuild.build({ entryPoints: ["app/pages.config.ts"], bundle: true, format: "esm", write: false, tsconfig: "tsconfig.json" });
const { appInfo, pages, hubs } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);
/** 不是頁面：題庫代碼的連結 */
const bank = { title: "公開題庫", slogan: "老師分享了一份題庫給你", imageSrc: "/images/covers/cutout/question-bank.webp" };
const all = { ...pages, ...hubs, bank }, keys = argv.length ? argv : Object.keys(all);
const unknown = keys.filter((key) => key !== "home" && !all[key]);
if (unknown.length) throw new Error(`沒有這個單元：${unknown.join("、")}`);

const data = (file, type) => `data:${type};base64,${readFileSync(file).toString("base64")}`;
const LOGO = data("public/icons/box.svg", "image/svg+xml");
const HOME_LINE = "全班一起玩的課堂遊戲";
/** 首頁「找教具」用的去背 3D 封面 */
const cover = (page) => `public${(page.illustrationSrc ?? page.imageSrc).replace("/warm/", "/cutout/").replace(/\.\w+$/, ".webp")}`;

// 完整字型切成一百多片，只放用得到的
const FONT = "node_modules/@fontsource-variable/chiron-goround-tc";
const text = new Set(`${appInfo.name}${HOME_LINE}${keys.map((k) => (all[k] ? all[k].title + all[k].slogan : "")).join("")}`);
const faces = [...readFileSync(`${FONT}/index.css`, "utf8").matchAll(/@font-face \{.*?\}/gs)].flatMap(([face]) => {
  const ranges = [...face.match(/unicode-range: (.*?);/s)[1].matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi)].map(([, a, b]) => [parseInt(a, 16), parseInt(b ?? a, 16)]);
  if (![...text].some((c) => ranges.some(([a, b]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b))) return [];
  return face.replace(/font-family: .*?;/, 'font-family: "OG";').replace(/url\(\.\/(.*?)\)/, (_, file) => `url("${data(`${FONT}/${file}`, "font/woff2")}")`);
}).join("\n");

// 預覽在手機上只有 300px 寬左右：字少、放大
const CSS = `${faces}
  .og { font-family: "OG"; font-weight: 900; color: #020d15 }
  .og-brand { display: flex; align-items: center; gap: 14px; font-size: 36px; line-height: 1 }
  .og-brand img { width: 60px; height: 60px }
  .og-name { line-height: 1.12; letter-spacing: -.02em; white-space: nowrap }
  .og-line { margin-top: 20px; line-height: 1.4 }
  .og-line span { display: inline-block }`;
/** 只在標點後面換行 */
const phrases = (line) => line.split(/(?<=[，、；])/).map((part) => `<span>${part}</span>`).join("");

const save = (key, path, alt, bytes) => {
  if (key === "bank" && !out) { writeFileSync("public/images/og/bank.jpg", bytes); return console.log("public/images/og/bank.jpg"); }
  const dir = out ? join(out, key) : join("app", path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "opengraph-image.jpg"), bytes);
  writeFileSync(join(dir, "opengraph-image.alt.txt"), alt);
  console.log(`${join(dir, "opengraph-image.jpg")} ${Math.round(bytes.length / 1024)} KB`);
};
const shot = async (page) => {
  await page.evaluate(async (t) => {
    await document.fonts.load('900 100px "OG"', t);
    await Promise.all([...document.images].filter((i) => i.closest(".og")).map((i) => i.decode()));
  }, [...text].join(""));
  return page.screenshot({ type: "jpeg", quality: 88 });
};

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const units = keys.filter((key) => key !== "home");
  if (units.length) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(`<style>${CSS}
      body { margin: 0; background: #f8f3e8 }
      .og { position: relative; width: 1200px; height: 630px; overflow: hidden }
      .og-brand { position: absolute; left: 56px; top: 48px }
      .og-text { position: absolute; left: 60px; top: 116px; bottom: 40px; width: 510px; display: flex; flex-direction: column; justify-content: center }
      .og-line { font-size: 35px; color: #45505a }
      .og-cover { position: absolute; right: 24px; top: 92px; width: 616px; height: 462px }
    </style><div class="og"></div>`);
    for (const key of units) {
      const { title, slogan, path } = all[key];
      await page.evaluate(({ brand, logo, title, line, src }) => {
        const size = Math.min(116, Math.floor(510 / [...title].length));
        document.querySelector(".og").innerHTML = `<div class="og-brand"><img src="${logo}">${brand}</div><div class="og-text"><div class="og-name" style="font-size:${size}px">${title}</div><div class="og-line">${line}</div></div><img class="og-cover" src="${src}">`;
      }, { brand: appInfo.name, logo: LOGO, title, line: phrases(slogan), src: data(cover(all[key]), "image/webp") });
      save(key, path, `${title}：${slogan}`, await shot(page));
    }
  }
  if (keys.includes("home")) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.addInitScript((t) => localStorage.setItem("home-theme", t), theme);
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 40_000 });
    await page.waitForSelector('.home[data-scene="ready"]', { timeout: 30_000 });
    await page.addStyleTag({ content: `${CSS}
      nextjs-portal, [data-home="chrome"] { display: none !important }
      .home-hero { padding: 0 0 0 56px !important; justify-content: center !important }
      .og-mark { width: 104px; height: 104px; margin: 0 0 20px -8px }
      .og-name { font-size: 104px }
      .og-line { font-size: 37px }` });
    await page.evaluate(({ logo, name, line }) => {
      const hero = document.querySelector(".home-hero");
      hero.classList.add("og");
      hero.innerHTML = `<img class="og-mark" src="${logo}"><div class="og-name">${name}</div><div class="og-line">${line}</div>`;
    }, { logo: LOGO, name: appInfo.name, line: HOME_LINE });
    await page.waitForTimeout(800);
    // 關於與贊助頁有自己的 openGraph，不會沿用首頁的圖，所以各放一份
    const bytes = await shot(page);
    for (const path of out ? ["/"] : ["/", "/about", "/sponsor", "/topics"]) save("home", path, `${appInfo.name}：${HOME_LINE}`, bytes);
  }
} finally {
  await browser.close();
}
