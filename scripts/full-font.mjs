// 完整中文字型（@fontsource-variable/chiron-goround-tc）的切片清單 → lib/generated/full-font.ts，由 lib/full-font.ts 加進頁面。
// 升級那個套件後重跑：node scripts/full-font.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const pkg = "@fontsource-variable/chiron-goround-tc";
const css = readFileSync(`node_modules/${pkg}/index.css`, "utf8");
const faces = [...css.matchAll(/url\(\.\/(files\/[^)]+)\)[\s\S]*?unicode-range: ([^;]+);/g)];
if (faces.length !== css.match(/@font-face/g).length) throw new Error("套件的 CSS 格式變了，有切片沒抓到");
mkdirSync("lib/generated", { recursive: true });
writeFileSync(
  "lib/generated/full-font.ts",
  `// scripts/full-font.mjs 產生，不要手改。用 new URL 才會被打包（檔名帶 hash、離線預先快取）\nexport const SLICES: [string, string][] = [\n${faces
    .map(([, file, range]) => `  [new URL("${pkg}/${file}", import.meta.url).href, "${range}"],`)
    .join("\n")}\n];\n`,
);
console.log(`${faces.length} 片`);
