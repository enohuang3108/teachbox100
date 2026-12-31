// 自己的渲染器跟 three.js 畫同一個東西比像素：改了 lib/gl/renderer.ts、shaders.ts、materials.ts、glb.ts 就跑。
//   node scripts/launcher/check-gl.mjs [拼圖存哪裡.png]
// 每個功能怎麼用看 check-gl.ts。差太多就失敗；邊緣抗鋸齒一定有一點差。
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";

const require = createRequire(import.meta.url), vite = dirname(require.resolve("vite/package.json", { paths: [dirname(require.resolve("vitest/package.json"))] }));
const esbuild = createRequire(`${vite}/`)("esbuild");
const { outputFiles } = await esbuild.build({ entryPoints: ["scripts/launcher/check-gl.ts"], bundle: true, format: "esm", target: "es2022", write: false, loader: { ".webp": "dataurl" }, tsconfig: "tsconfig.json", define: { "process.env.NODE_ENV": '"test"' } });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] }), page = await browser.newPage({ viewport: { width: 1320, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => (m.type() === "error" ? errors.push(m.text()) : console.log(m.text())));
await page.route("http://check.local/**", (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/main.js") return route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text });
  if (path === "/ichiban-crayon.glb") return route.fulfill({ body: readFileSync("public/3d_model/ichiban-crayon.glb") });
  return route.fulfill({ contentType: "text/html", body: '<!doctype html><meta charset="utf-8"><body><script type="module" src="/main.js"></script>' });
});
await page.goto("http://check.local/");
await page.waitForFunction(() => window.rows, null, { timeout: 60000 }).catch(() => {});
const rows = (await page.evaluate(() => window.rows)) ?? [];
if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });
await browser.close();
for (const r of rows) console.log(`${r.over8 > 1.5 || r.mean > 0.6 ? "✗" : "✓"} ${r.name}：平均 ${r.mean.toFixed(3)}、>8 ${r.over8.toFixed(2)}%、>32 ${r.over32.toFixed(2)}%`);
if (errors.length || !rows.length || rows.some((r) => r.over8 > 1.5 || r.mean > 0.6)) { console.error(errors.join("\n")); process.exit(1); }
