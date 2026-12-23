// 把 three.js 版城堡戰的場景匯出成自己的引擎讀的檔：public/launcher/cannon.bin
// 不會動的（地形、樹石、小屋）照材質合併、烘好位置；城堡每一塊磚與零件、大砲保留身分（之後開砲、打垮要用）。
// 先開 dev server（engine.js 在開發模式把場景掛在 window.__cannon），再：
//   node scripts/launcher/export-cannon.mjs <port>
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createPacker } from "./pack.mjs";
import { extractField, packField } from "./field.mjs";

const port = process.argv[2] ?? "3100";
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (let i = 0; i < 60; i++) {
  try {
    await page.goto(`http://localhost:${port}/three/cannon`, { waitUntil: "load", timeout: 180000 });
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 3000));
  }
}
await page.waitForFunction(() => window.__cannon, null, { timeout: 180000 });

const raw = await page.evaluate(extractField, "cannon");
await browser.close();

// ---------- 在 node 這邊打包成二進位 ----------
const packer = createPacker();
const header = packField(raw, packer);
const { finish } = packer;
const { staticBatches, staticInstanced, staticNodes, shapes } = header;
const { packed, raw: rawSize, json: jsonSize, br: brSize } = finish(header);
mkdirSync("public/launcher", { recursive: true });
writeFileSync("public/launcher/cannon.bin", packed);
const hash = createHash("md5").update(packed).digest("hex").slice(0, 8);
mkdirSync("components/cannon-lite/generated", { recursive: true });
writeFileSync("components/cannon-lite/generated/scene.ts", `// scripts/launcher/export-cannon.mjs 產生，不要手改\nexport const CANNON_SCENE = "/launcher/cannon.bin?v=${hash}";\n/** 解開後的大小：worker 先開好這麼大的空間，邊收邊填 */\nexport const CANNON_SIZE = ${rawSize};\n`);
console.log(`cannon.bin 傳輸 ${Math.round(packed.length / 1024)} KB（解開 ${Math.round(rawSize / 1024)} KB；brotli 可到 ${Math.round(brSize / 1024)} KB）；合併 ${staticBatches.length} 批、重複擺放 ${staticInstanced.length} 組、門窗 ${staticNodes.length} 個、形狀 ${Object.keys(shapes).length} 種、JSON ${Math.round(jsonSize / 1024)} KB`);
