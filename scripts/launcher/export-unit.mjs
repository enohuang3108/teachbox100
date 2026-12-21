// 匯出單元的場景檔（scripts/launcher/scene-export.mjs）。先開 dev server，再：
//   node scripts/launcher/export-unit.mjs <單元> <port>
// 新單元在 UNITS 加一列：three.js 版的網址、window 上掛 exportable 的名字。
import { exportUnit } from "./scene-export.mjs";

const UNITS = {
  morris: { path: "/quiz/morris", global: "__morris" },
};

const [name, port = "3100"] = process.argv.slice(2);
const unit = UNITS[name];
if (!unit) {
  console.error(`不認得的單元：${name}（有：${Object.keys(UNITS).join("、")}）`);
  process.exit(1);
}
await exportUnit({ name, port, ...unit });
