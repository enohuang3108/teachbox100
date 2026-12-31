#!/usr/bin/env node
/**
 * 產生首頁的靜態圖：開場右下角的檯面（public/images/home/corner.webp）與四座島（public/images/home/islands/*.webp）。
 * 3D 載好之前、以及跑不動 3D 的裝置看的就是它。
 * 改了 components/home/islands/models.js、城堡戰的模型，或 stage.ts 的位置，就重跑一次。
 *
 *   node scripts/home-stills.mjs [http://localhost:3000]   # 要先開 pnpm dev
 */
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const OUT = "public/images/home/islands";
const SIZE = 1000;
const VIEW = { width: 1440, height: 810 };

// 直接從 stage.ts 讀 key 與寬度，不另外抄一份
const stage = readFileSync("components/home/stage.ts", "utf8");
const margin = 1.3; // 圖寬是島寬的幾倍
const islands = [...stage.matchAll(/key: "(\w+)"[\s\S]*?wide: \{[^}]*w: ([\d.]+)/g)].map(([, key, w]) => ({ key, w: Number(w) }));

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
try {
  // 開場整個畫面的構圖（CSS 用 object-fit: contain 置中）：橫式一張、直式一張
  for (const [file, view, scale] of [["corner", { width: 1440, height: 900 }, 1], ["corner-tall", { width: 390, height: 844 }, 2]]) {
    const page = await browser.newPage({ viewport: view });
    await page.goto(`${base}/three/home`);
    await page.waitForFunction(() => window.__homeScene, null, { timeout: 60_000 });
    await page.waitForTimeout(1500);
    const webp = await page.evaluate(async ([w, h]) => {
      const img = new Image();
      img.src = window.__homeScene.corner(w, h);
      await img.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
      canvas.getContext("2d").drawImage(img, 0, 0);
      return canvas.toDataURL("image/webp", 0.85);
    }, [view.width * scale, view.height * scale]);
    const bytes = Buffer.from(webp.split(",")[1], "base64");
    writeFileSync(`public/images/home/${file}.webp`, bytes);
    console.log(`public/images/home/${file}.webp ${Math.round(bytes.length / 1024)} KB`);
    await page.close();
  }
  for (const [i, { key, w }] of islands.entries()) {
    const page = await browser.newPage({ viewport: VIEW });
    await page.goto(`${base}/three/home`);
    await page.waitForFunction(() => window.__homeScene, null, { timeout: 60_000 });
    await page.waitForTimeout(2000); // 等扭蛋掉進機器
    const url = await page.evaluate(
      async ([i, size, zoom]) => {
        // 畫兩倍再縮，邊緣才乾淨
        const img = new Image();
        img.src = window.__homeScene.still(i, size * 2, size * 2, zoom * 2);
        await img.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, size, size);
        return canvas.toDataURL("image/webp", 0.85);
      },
      [i, SIZE, SIZE / (w * margin * VIEW.width)],
    );
    const file = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(`${OUT}/${key}.webp`, file);
    console.log(`${OUT}/${key}.webp ${Math.round(file.length / 1024)} KB`);
    await page.close();
  }
} finally {
  await browser.close();
}
