#!/usr/bin/env node
/**
 * 審核公開題庫。讀 .env.local 的 DATABASE_URL、DATA_KEY 與 Redis；要看別的資料庫就在前面加 DATABASE_URL=…
 *   node scripts/public-banks.mjs                 列出要看的每個版本：雜湊、狀態、檢舉原因、別人看得到的全部內容。
 *                                                 老師設成只有自己、或有學生姓名沒公開的，只列雜湊與狀態
 *                                                 有人檢舉時 Sentry 會通知；檢舉不會自動停用，由你決定
 *   node scripts/public-banks.mjs hide <雜湊>       還在看：先停用這一版，別的老師加入的那份留著，之後用 restore 恢復
 *   node scripts/public-banks.mjs restore <雜湊>    沒問題：放行這一版，檢舉算處理完；作者改過就是新版本，重新算
 *   node scripts/public-banks.mjs remove <雜湊>     有問題：下架這一版
 *   加 --dry-run 只看會動到什麼；沒有終端機可以回答確認時加 --yes
 *   內容已經改掉或刪掉、只剩雜湊的版本，要加 --old 才能處理
 *
 * 只對雜湊那一版生效：看完之後作者又改過，會停下來請你重看（規則在 docs/shared-bank-review.md）。
 * 下架：公開題庫與代碼都停用，別的老師加入的那份在他們下次連上時移除；作者的原稿還在他的帳號裡，改過要再審。
 *       題目相同的別份先隱藏並列出來，要另外看。
 * 下架後恢復：新的人可以加入；已經被移除的不會自動回來。
 */
import { Redis } from "@upstash/redis";
import { createDecipheriv, hkdfSync } from "node:crypto";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import pg from "pg";
import { hide, remove, restore, versions } from "../lib/library/review.mjs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
for (const name of ["DATABASE_URL", "DATA_KEY"])
  if (!process.env[name]) {
    console.error(`缺 ${name}`);
    process.exit(1);
  }
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const [action = "list", hash = ""] = args.filter((a) => !a.startsWith("--"));
const REASONS = { privacy: "個資", copyright: "版權", unfit: "不適合學生", wrong: "錯很多" };
const GRADES = ["不分年級", "一年級", "二年級", "三年級", "四年級", "五年級", "六年級", "七年級", "八年級", "九年級"];
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const query = (sql, params) => db.query(sql, params);

/** 資料庫來的字都是別人打的：控制字元能改寫終端機畫面，左右翻轉能讓人看錯，印之前一律拿掉 */
const safe = (text) => String(text ?? "").replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, " ");

/** 跟 lib/crypt.ts 的 unseal 一樣 */
function unseal(payload, context) {
  const key = Buffer.from(hkdfSync("sha256", Buffer.from(process.env.DATA_KEY, "base64"), "", "teachbox100:seal", 32));
  const open = createDecipheriv("aes-256-gcm", key, payload.subarray(1, 13), { authTagLength: 16 }).setAAD(Buffer.from(context)).setAuthTag(payload.subarray(13, 29));
  return JSON.parse(Buffer.concat([open.update(payload.subarray(29)), open.final()]).toString("utf8"));
}

function print(v) {
  const state = v.state === "removed" ? "已下架" : v.state === "hidden" ? "已隱藏" : v.approved ? "共享中（放行過）" : "共享中";
  console.log(`\n${v.hash}\n  ${state}  檢舉：${v.reasons.map((r, i) => `${REASONS[r] ?? safe(r)}${v.notes[i] ? `（${safe(v.notes[i])}）` : ""}`).join("、") || "無"}${v.edited ? "  ⚠ 檢舉之後內容改過" : ""}`);
  if (v.gone) return console.log("  這一版已經改掉或刪掉，只剩雜湊（作者還有別的版本時，處理要加 --old）");
  if (!v.payload) return console.log("  現在沒有要公開，內容不顯示");
  const bank = unseal(v.payload, `library:${v.user_id}:bank:${v.bank_id}`);
  const active = bank.questions.filter((q) => !bank.off.includes(q.id));
  console.log(`  ${safe(bank.title)}  作者：${safe(v.name) || "（沒留名字）"}  ${GRADES[bank.grade] ?? "未分類"}・${safe(bank.subject ?? "未分類")}  代碼 ${v.code}  玩過 ${v.plays} 局`);
  for (const [i, q] of (active.length ? active : bank.questions).entries()) console.log(`  ${i + 1}. ${safe(q.text)}  ${(q.options ?? []).map(safe).join("／")}  答：${safe(q.answer)}${q.explanation ? `  解析：${safe(q.explanation)}` : ""}`);
}

/** 網站的快取看這裡知道有變動（lib/library/cached.ts），寫得進去就馬上生效 */
async function tellCaches(ids) {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return console.log("沒有 Redis 設定：代碼最慢 1 小時、公開題庫最慢 30 分鐘後更新");
  const pipeline = new Redis({ url, token }).pipeline();
  for (const id of ["public-banks", ...ids]) pipeline.set(`changed:${id}`, Date.now(), { ex: 86_400 });
  await pipeline.exec();
  console.log("網站已經更新");
}

async function confirmed(question) {
  if (flag("--yes")) return true;
  if (!process.stdin.isTTY) {
    console.error("這裡沒辦法回答，確定要做就加 --yes");
    return false;
  }
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await ask.question(`${question}（輸入 yes）`);
  ask.close();
  return answer.trim() === "yes";
}

const ACTIONS = {
  hide: { run: hide, ask: "先停用這一版？別的老師加入的那份會留著", done: "已停用" },
  restore: { run: restore, ask: "放行這一版？", done: "已恢復" },
  remove: { run: remove, ask: "下架這一版，別的老師加入的那份會一起移除，恢復也不會自動回來。確定？", done: "已下架" },
};
async function act() {
  await query("begin");
  const { run, ask, done } = ACTIONS[action];
  const { changed, others = [] } = await run(query, hash, { old: flag("--old") });
  if (others.length) console.log(`這幾版會先隱藏，要另外看：\n${others.map((o) => `  ${o}`).join("\n")}`);
  const go = !flag("--dry-run") && (await confirmed(ask));
  if (!go) {
    await query("rollback");
    return console.log("沒有動");
  }
  await query("commit");
  console.log(done);
  await tellCaches(changed);
}

await db.connect();
try {
  if (action === "list") {
    const all = await versions(query);
    all.forEach(print);
    console.log(`\n共 ${all.length} 個版本`);
  } else if (Object.hasOwn(ACTIONS, action) && hash) await act();
  else {
    console.error("用法：node scripts/public-banks.mjs [list | hide <雜湊> | restore <雜湊> | remove <雜湊>] [--dry-run] [--yes] [--old]");
    process.exitCode = 1;
  }
} catch (error) {
  // 資料庫的錯誤訊息也可能帶到內容
  console.error(safe(error.message));
  process.exitCode = 1;
} finally {
  await db.end();
}
