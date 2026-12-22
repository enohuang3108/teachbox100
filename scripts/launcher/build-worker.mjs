// 打包一個單元自己的引擎，產物：
// - components/<單元>-lite/generated/worker-src.ts：引擎程式與啟動程式（4 KB）的字串。直接開網址時寫在 HTML 裡（lib/gl/InlineBoot.tsx），
//   站內換頁時跟著頁面的 JS 來
// - public/launcher/<單元>-worker.<hash>.js：同一份引擎程式，滑到連結預熱時用；網址在 generated/boot.ts
// 改了 lib/gl/、components/<單元>-lite/ 或重新匯出場景檔就重跑：
//   node scripts/launcher/build-worker.mjs <單元>   單元列在 lib/gl/lite-units.json
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";

// esbuild 沒有直接列在依賴裡，借 vitest 底下那份
const require = createRequire(import.meta.url);
const vite = dirname(require.resolve("vite/package.json", { paths: [dirname(require.resolve("vitest/package.json"))] }));
const esbuild = createRequire(`${vite}/`)("esbuild");

const units = JSON.parse(readFileSync("lib/gl/lite-units.json", "utf8"));
const name = process.argv[2];
if (!units[name]) { console.error(`不認得的單元：${name}（lib/gl/lite-units.json 有：${Object.keys(units).join("、")}）`); process.exit(1); }
const dir = `components/${name}-lite`;
for (const f of ["worker.ts", "unit.ts"]) if (!existsSync(`${dir}/${f}`)) { console.error(`找不到 ${dir}/${f}`); process.exit(1); }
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

// 啟動程式：單元的 unit.ts（場景檔網址由它 import 進來）。跟引擎程式一起原樣放進 HTML 的 <script>（lib/gl/InlineBoot.tsx）
const workerUrl = `/launcher/${name}-worker.${hash}.js`;
const exported = readFileSync(`${dir}/unit.ts`, "utf8").match(/export const (\w+) = defineLiteUnit/)?.[1];
if (!exported) { console.error(`${dir}/unit.ts 要 export const <名字> = defineLiteUnit(...)`); process.exit(1); }
const boot = await esbuild.build({
  stdin: { contents: `import { bootEngine } from "./lib/gl/shell";\nimport { ${exported} } from "./${dir}/unit";\nbootEngine(${exported});`, resolveDir: process.cwd(), loader: "ts" },
  bundle: true, minify: true, format: "iife", target: "es2022", write: false, tsconfig: "tsconfig.json", legalComments: "none",
});
const bootCode = boot.outputFiles[0].text;
if (/<\/script|<!--/i.test(code + bootCode)) { console.error("程式裡有 </script 或 <!--，放不進 HTML"); process.exit(1); }
writeFileSync(
  `${dir}/generated/boot.ts`,
  `// scripts/launcher/build-worker.mjs 產生，不要手改。來源：${inputs.join("、")}\n/** 滑到連結預熱時用的引擎網址 */\nexport const WORKER_URL = "${workerUrl}";\n`,
);
writeFileSync(
  `${dir}/generated/worker-src.ts`,
  `// scripts/launcher/build-worker.mjs 產生，不要手改\nexport const WORKER_SRC = ${JSON.stringify(code)};\nexport const BOOT_SRC = ${JSON.stringify(bootCode)};\n`,
);
console.log(`啟動程式 ${(bootCode.length / 1024).toFixed(1)} KB`);
