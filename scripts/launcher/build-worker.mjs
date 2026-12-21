// 打包城堡戰自己的引擎，兩份產物（檔名帶內容的 hash，網址寫進 components/cannon-lite/generated/boot.ts）：
// - public/launcher/cannon-worker.<hash>.js：worker（引擎本體）
// - public/launcher/cannon-boot.<hash>.js：啟動程式（1–2 KB），以 <script async fetchpriority="high"> 放進 <head>，
//   直接開網址時最早啟動 worker；站內換頁時 LiteScene 用同一個 worker 網址
// 改了 lib/gl/、components/cannon-lite/ 或重新匯出場景檔就重跑：
//   node scripts/launcher/build-worker.mjs <單元>   單元：cannon（預設）、home、或 components/<單元>-lite/ 存在的任何單元
// 產物檔名是 <單元>-worker.*.js、<單元>-boot.*.js
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";

// esbuild 沒有直接列在依賴裡，借 vitest 底下那份
const require = createRequire(import.meta.url);
const vite = dirname(require.resolve("vite/package.json", { paths: [dirname(require.resolve("vitest/package.json"))] }));
const esbuild = createRequire(`${vite}/`)("esbuild");

const name = process.argv[2] ?? "cannon";
const dir = `components/${name}-lite`;
if (!existsSync(`${dir}/worker.ts`)) { console.error(`找不到 ${dir}/worker.ts`); process.exit(1); }
const result = await esbuild.build({
  entryPoints: [`${dir}/worker.ts`],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  write: false,
  metafile: true,
  tsconfig: "tsconfig.json",
  legalComments: "none",
});
const code = result.outputFiles[0].text;
const inputs = Object.keys(result.metafile.inputs).sort();
const hash = createHash("md5").update(code).digest("hex").slice(0, 10);
for (const f of readdirSync("public/launcher")) if (new RegExp(`^${name}-(boot|worker)\\..*\\.js$`).test(f)) rmSync(`public/launcher/${f}`);
writeFileSync(`public/launcher/${name}-worker.${hash}.js`, code);
console.log(`worker ${Math.round(code.length / 1024)} KB（${inputs.length} 個檔）→ /launcher/${name}-worker.${hash}.js`);

// 啟動程式：worker 與場景檔的網址直接編進去
const sceneTs = readFileSync(`${dir}/generated/scene.ts`, "utf8");
const scene = sceneTs.match(/"(.*?)"/)[1], sceneSize = Number(sceneTs.match(/SCENE_SIZE = (\d+)/)?.[1] ?? 0);
const restUrl = sceneTs.match(/HOME_REST = "(.*?)"/)?.[1] ?? "", restSize = Number(sceneTs.match(/REST_SIZE = (\d+)/)?.[1] ?? 0);
const fieldUrl = sceneTs.match(/HOME_FIELD = "(.*?)"/)?.[1] ?? "";
const boot = await esbuild.build({
  entryPoints: [`${dir}/boot-entry.ts`],
  bundle: true, minify: true, format: "iife", target: "es2022", write: false, tsconfig: "tsconfig.json", legalComments: "none",
  define: { __WORKER_URL__: JSON.stringify(`/launcher/${name}-worker.${hash}.js`), __SCENE__: JSON.stringify(scene), __SCENE_SIZE__: String(sceneSize), __REST__: JSON.stringify(restUrl), __REST_SIZE__: String(restSize), __FIELD__: JSON.stringify(fieldUrl) },
});
const bootCode = boot.outputFiles[0].text;
const bootHash = createHash("md5").update(bootCode).digest("hex").slice(0, 10);
writeFileSync(`public/launcher/${name}-boot.${bootHash}.js`, bootCode);
writeFileSync(
  `${dir}/generated/boot.ts`,
  `// scripts/launcher/build-worker.mjs 產生，不要手改。來源：${inputs.join("、")}\nexport const BOOT_URL = "/launcher/${name}-boot.${bootHash}.js";\nexport const WORKER_URL = "/launcher/${name}-worker.${hash}.js";\n`,
);
// 站內換頁用：worker 程式碼跟著頁面的 JS 來，用 Blob 開，不用再等一個請求
writeFileSync(
  `${dir}/generated/worker-src.ts`,
  `// scripts/launcher/build-worker.mjs 產生，不要手改\nexport const WORKER_SRC = ${JSON.stringify(code)};\n`,
);
console.log(`boot ${(bootCode.length / 1024).toFixed(1)} KB → /launcher/${name}-boot.${bootHash}.js`);
