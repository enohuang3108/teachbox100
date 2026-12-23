// 匯出單元的場景檔（scripts/launcher/scene-export.mjs）。先開 dev server，再：
//   node scripts/launcher/export-unit.mjs <單元> <port>
// 單元列在 lib/gl/lite-units.json：three 是 three.js 版的網址，export.global 是它掛 exportable 的 window 名字。
import { readFileSync } from "node:fs";
import { exportUnit } from "./scene-export.mjs";

const units = JSON.parse(readFileSync("lib/gl/lite-units.json", "utf8"));
const [name, port = "3100"] = process.argv.slice(2);
const unit = units[name];
if (!unit?.export) {
  console.error(`不認得的單元：${name}（lib/gl/lite-units.json 裡有 export 的：${Object.keys(units).filter((k) => units[k].export).join("、")}）`);
  process.exit(1);
}
await exportUnit({ name, port, path: unit.three, global: unit.export.global });
