// 出題稿 → content/banks/<代號>.json ＋ meta/<代號>.json
// 用法：node scripts/banks/import-draft.mjs g1-math 出題稿.txt
//
// 出題稿一行一題，用 | 分欄；「# 主題名稱」換主題，空行略過：
//   難度(E/N/H)|題幹|正確答案|錯誤選項;錯誤選項;錯誤選項|解析|驗算式|來源
// 是非題的答案寫「是」或「否」，錯誤選項留空。驗算式與來源可以不寫。
// 正確答案的位置由程式平均分配，出題時不用管。
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [id, draft] = process.argv.slice(2);
if (!id || !draft) throw new Error("用法：node scripts/banks/import-draft.mjs <代號> <出題稿>");
const root = join(import.meta.dirname, "../../content/banks");
const entry = JSON.parse(readFileSync(join(root, "catalog.json"), "utf8")).banks.find((b) => b.id === id);
if (!entry) throw new Error(`catalog 沒有 ${id}`);

// 固定種子：同一份稿轉幾次結果都一樣，diff 才看得懂
let seed = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const shuffle = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const slots = {};
const nextSlot = (size) => {
  if (!slots[size]?.length) slots[size] = shuffle(Array.from({ length: size }, (_, i) => i));
  return slots[size].pop();
};

const LEVEL = { E: "easy", N: "normal", H: "hard" };
const drafts = [];
let topic = "";
readFileSync(draft, "utf8").split("\n").forEach((line, i) => {
  if (!line.trim()) return;
  if (line.startsWith("#")) {
    topic = line.replace(/^#+\s*/, "").trim();
    return;
  }
  const [level, text, answer, wrong = "", explanation = "", check = "", source = ""] = line.split("|").map((s) => s.trim());
  if (!LEVEL[level] || !text || !answer) throw new Error(`第 ${i + 1} 行格式不對：${line}`);
  drafts.push({ topic, level, text, answer, wrong, explanation, check, source });
});

// 主題與難度打散：依照題庫順序出題時，才不會前面全是簡單的、同一個主題連著出
const questions = [];
const meta = {};
shuffle(drafts).forEach(({ topic, level, text, answer, wrong, explanation, check, source }) => {
  const qid = `${id}-${String(questions.length + 1).padStart(3, "0")}`;
  const base = { id: qid, difficulty: LEVEL[level] };
  if (wrong) {
    const others = shuffle(wrong.split(";").map((s) => s.trim()));
    others.splice(nextSlot(others.length + 1), 0, answer);
    questions.push({ ...base, type: "choice", text, options: others, answer, explanation });
  } else questions.push({ ...base, type: "boolean", text, answer, explanation });
  meta[qid] = { topic, ...(check && { check }), ...(source && { source }) };
});

const write = (path, data) => writeFileSync(join(root, path), `${JSON.stringify(data, null, 1)}\n`);
const SHARED = {"國語": "國語文", "國文": "國語文", "生物": "自然", "理化": "自然", "地球科學": "自然", "歷史": "社會", "地理": "社會", "公民": "社會", "健康與體育": "健體", "綜合活動": "綜合"};
write(`${id}.json`, { id, title: entry.title, grade: entry.grade, subject: SHARED[entry.subject] ?? entry.subject, questions, off: [], updatedAt: Date.UTC(2026, 11, 28) });
write(`meta/${id}.json`, { questions: meta });
console.log(`${id}：${questions.length} 題`);
