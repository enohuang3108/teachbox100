#!/usr/bin/env node
/** 從 public/icons/box.svg 產生分頁圖示、App 圖示與結構化資料的 logo：node scripts/icons.mjs。換了圖要把 app/layout.tsx 與 manifest.json 的 ?v= 加一 */
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const svg = readFileSync("public/icons/box.svg", "utf8");
// apple：iOS 自己切圓角，給滿版白底；其餘是白底圓角磚，深色的瀏覽器介面上才看得到
const ICONS = [[32, 0.2, 0.94], [180, 0, 0.74], [192, 0.22, 0.76], [512, 0.22, 0.76]];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [size, radius, fill] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}div{display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:${size * radius}px;background:#fff}svg{width:${size * fill}px}</style><div>${svg}</div>`);
  await page.screenshot({ path: `public/icons/favicon-${size}.png`, omitBackground: true });
}
await browser.close();
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");
await sharp("public/icons/favicon-512.png").webp({ quality: 92 }).toFile("public/icons/logo-tile.webp");
