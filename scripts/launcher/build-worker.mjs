// 打包一個單元自己的引擎，產物：
// - components/<單元>-lite/generated/worker-src.ts：引擎程式與啟動程式（4 KB）的字串。直接開網址時寫在 HTML 裡（lib/gl/InlineBoot.tsx），
//   站內換頁時跟著頁面的 JS 來
// - public/launcher/<單元>-worker.<hash>.js：同一份引擎程式，滑到連結預熱時用；網址在 generated/boot.ts
// 改了 lib/gl/、components/<單元>-lite/ 或重新匯出場景檔就重跑：
//   node scripts/launcher/build-worker.mjs <單元>   單元列在 lib/gl/lite-units.json
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { esbuild } from "./esbuild.mjs";
import { litePlugin } from "./practice/alias.mjs";

const units = JSON.parse(readFileSync("lib/gl/lite-units.json", "utf8"));
const name = process.argv[2];
if (!units[name]) { console.error(`不認得的單元：${name}（lib/gl/lite-units.json 有：${Object.keys(units).join("、")}）`); process.exit(1); }
const dir = `components/${name}-lite`;
for (const f of ["worker.ts", "unit.ts"]) if (!existsSync(`${dir}/${f}`)) { console.error(`找不到 ${dir}/${f}`); process.exit(1); }
// 沒放新動物的場景不帶骨架與分檔載入程式。匯出時以實際擺出的批次決定。
const animals = (units[name].practice || name === "home") && readFileSync(`${dir}/generated/scene.ts`, "utf8").includes("HAS_ANIMALS = true");
// 在縮名之前就移除選用段落，避免未使用的參數、方法甚至區域變數改變既有 worker 的內容雜湊。
const omitAnimals = {
  name: "omit-animals",
  setup(build) {
    build.onLoad({ filter: /components\/(home\/islands\/folk\.js|practice\/scene\.js|practice-lite\/world\.ts|home-lite\/folk\.ts)$/ }, ({ path }) => ({
      contents: readFileSync(path, "utf8").replace(/\/\* @animals \*\/[^]*?\/\* @end \*\//g, ""),
      loader: path.endsWith(".ts") ? "ts" : "js",
    }));
  },
};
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
  // 教學單元：場景程式跟 three.js 版同一份，three 換成自己引擎的替身
  // 場景用不到的函式會提到替身沒有的東西，打包時會被拿掉；真的用到的 export-practice.mjs 會先跑出錯
  plugins: [...(animals ? [] : [omitAnimals]), ...(units[name].practice ? [litePlugin] : [])],
  ...(units[name].practice ? { logOverride: { "import-is-undefined": "silent" } } : {}),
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
