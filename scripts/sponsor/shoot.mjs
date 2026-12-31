#!/usr/bin/env node
/**
 * 拍贊助頁與感謝頁的圖層（六套季節配色），並寫出各圖層的位置。不用開 dev server。
 *   node scripts/sponsor/shoot.mjs                          換掉 public/images/sponsor/
 *   node scripts/sponsor/shoot.mjs --out /tmp/x winter      只拍一套到別的地方看
 */
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { esbuild } from "../launcher/esbuild.mjs";

/** 每一季都一樣的，只拍一張 */
const SHARED = ["people", "people-back", "puff"];
const args = process.argv.slice(2), test = args[0] === "--out", out = test ? args.splice(0, 2)[1] : "public/images/sponsor";
mkdirSync(out, { recursive: true });
const { outputFiles } = await esbuild.build({ entryPoints: ["scripts/sponsor/studio.js"], bundle: true, format: "esm", target: "es2022", write: false, loader: { ".webp": "dataurl" }, tsconfig: "tsconfig.json", define: { "process.env.NODE_ENV": '"production"' } });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => m.type() === "error" && console.error(m.text()));
  await page.route("http://sponsor.test/**", (r) => r.fulfill(r.request().url().endsWith("main.js") ? { contentType: "text/javascript", body: outputFiles[0].text } : { contentType: "text/html", body: '<!doctype html><meta charset="utf-8"><script type="module" src="/main.js"></script>' }));
  await page.goto("http://sponsor.test/");
  await page.waitForFunction(() => window.sponsor, null, { timeout: 20_000 });
  const themes = args.length ? args : await page.evaluate(() => window.sponsor.themes);
  const jobs = [...SHARED.map((kind) => [kind, "summer"]), ...themes.flatMap((theme) => ["sponsor", "thanks", "train", "cup", "props", "author", "pond"].map((kind) => [kind, theme]))];
  for (const [kind, theme] of jobs) {
    const bytes = Buffer.from((await page.evaluate(([k, t]) => window.sponsor.shoot(k, t), [kind, theme])).split(",")[1], "base64"), file = `${out}/${SHARED.includes(kind) ? kind : `${kind}-${theme}`}.webp`;
    writeFileSync(file, bytes); console.log(`${file} ${Math.round(bytes.length / 1024)} KB`);
  }
  const layout = JSON.stringify(await page.evaluate(() => window.sponsor.layout()), null, 2);
  writeFileSync(test ? `${out}/layout.json` : "components/sponsor/generated/layout.ts", test ? layout : `// scripts/sponsor/shoot.mjs 產生，不要手改\nexport const LAYOUT = ${layout};\n`);
} finally {
  await browser.close();
}
