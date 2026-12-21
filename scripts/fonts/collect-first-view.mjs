// 收集每個單元頁一打開就看得到的字，寫進 scripts/fonts/first-view.txt；scripts/unit-fonts.py 拿它做首屏字型。
// 改了設定卡、頂列或單元標題的字就重跑：先開 dev server，再 node scripts/fonts/collect-first-view.mjs <port>
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
const port = process.argv[2] ?? "3100";
const paths = [...new Set([...readFileSync("app/pages.config.ts", "utf8").matchAll(/path: "(\/[^"]+)"/g)].map((m) => m[1]))].filter((path) => path !== "/"); // 首頁有自己的字型（scripts/home-assets.py）
const browser = await chromium.launch();
const seen = new Set();
for (const viewport of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
  const page = await browser.newPage({ viewport });
  for (const path of paths) {
    await page.goto(`http://localhost:${port}${path}`, { waitUntil: "load", timeout: 120000 });
    await page.waitForTimeout(1500);
    const text = await page.evaluate(() => document.body.innerText);
    for (const c of text) if (c.codePointAt(0) > 126) seen.add(c);
  }
  await page.close();
}
await browser.close();
const out = [...seen].sort().join("");
writeFileSync("scripts/fonts/first-view.txt", out + "\n");
console.log(`${paths.length} 頁、${seen.size} 字`);
