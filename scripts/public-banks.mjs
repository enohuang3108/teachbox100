#!/usr/bin/env node
/**
 * 處理被檢舉的共享題庫。讀 .env.local 的 DATABASE_URL 與 Redis；要看別的資料庫就在前面加 DATABASE_URL=…
 *   node scripts/public-banks.mjs                  列出還沒處理的檢舉、已隱藏的，與下架名單
 *   node scripts/public-banks.mjs restore <代碼>    沒問題：放回共享題庫，這批檢舉不再算
 *   node scripts/public-banks.mjs remove <代碼>     有問題：下架
 *   加 --dry-run 只看會動到什麼；沒有終端機可以回答確認時加 --yes
 *
 * 下架：共享題庫與代碼都停用，別的老師加入的那份在他們下次連上時移除，同樣內容的副本不能再共享；作者的原稿還在他的帳號裡。
 * 下架後恢復：作者下次同步就能再共享，新的人可以加入；已經被移除的不會自動回來。
 */
import { Redis } from "@upstash/redis";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import pg from "pg";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) {
  console.error("缺 DATABASE_URL");
  process.exit(1);
}
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const [action = "list", code = ""] = args.filter((a) => !a.startsWith("--"));
const REASONS = { privacy: "個資", copyright: "版權", unfit: "不適合學生", wrong: "錯很多" };
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });

/** 網站的快取看這裡知道有變動（lib/library/cached.ts），寫得進去就馬上生效 */
async function tellCaches(ids) {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return console.log("沒有 Redis 設定：代碼最慢 1 小時、共享題庫最慢 30 分鐘後更新");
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

async function list() {
  const { rows } = await db.query(
    `select s.code, s.public_state, r2.joined_id is not null as removed, p.title, p.sample, a.name,
       array_remove(array_agg(r.reason order by r.created_at) filter (where not r.handled), null) as reasons
     from bank_shares s
     left join removed_banks r2 on r2.joined_id = s.joined_id
     left join public_banks p on p.user_id = s.user_id and p.bank_id = s.bank_id
     left join authors a on a.user_id = s.user_id
     left join bank_reports r on r.user_id = s.user_id and r.bank_id = s.bank_id
     group by s.code, s.public_state, r2.joined_id, p.title, p.sample, a.name
     having s.public_state <> 'ok' or r2.joined_id is not null or bool_or(not r.handled)
     order by r2.joined_id is not null, count(*) filter (where not r.handled) desc`,
  );
  for (const { code, public_state, removed, title, sample, name, reasons } of rows) {
    const state = removed ? "已下架" : public_state === "hidden" ? "已隱藏" : "共享中";
    console.log(`${code}  ${state}  ${title ?? "（現在沒有共享）"}  ${name || "（沒留名字）"}  檢舉：${reasons?.map((r) => REASONS[r] ?? r).join("、") || "無"}`);
    for (const q of sample ?? []) console.log(`        ${q.text}`);
  }
  console.log(`共 ${rows.length} 份`);
}

async function act() {
  await db.query("begin");
  const { rows } = await db.query("select user_id, bank_id, joined_id, content, plays from bank_shares where code = $1 for update", [code.toUpperCase()]);
  if (!rows[0]) throw new Error(`找不到 ${code}`);
  const { user_id, bank_id, joined_id, content, plays } = rows[0];
  const bank = [user_id, bank_id];
  const joined = await db.query("select count(*)::int as n from library where kind = 'bank' and id = $1 and payload is not null", [joined_id]);
  const same = await db.query("select joined_id from bank_shares where open and content = $1 and joined_id <> $2", [content, joined_id]);
  console.log(`${code}：玩過 ${plays} 局，${joined.rows[0].n} 個登入的老師加入過（沒登入的不知道有幾個），另外 ${same.rowCount} 份共享中的內容一樣`);
  if (flag("--dry-run")) {
    console.log(`--dry-run：沒有${action === "remove" ? "下架" : "恢復"}`);
    return db.query("rollback");
  }
  const question = action === "remove" ? "下架後，別的老師加入的那份會一起移除，恢復也不會自動回來。確定？" : "放回去？";
  if (!(await confirmed(question))) {
    console.log("沒有動");
    return db.query("rollback");
  }
  await db.query("update bank_reports set handled = true where user_id = $1 and bank_id = $2", bank);
  await db.query("update bank_shares set public_state = 'ok' where user_id = $1 and bank_id = $2", bank);
  if (action === "remove") {
    await db.query("insert into removed_banks (joined_id, content) values ($1, $2) on conflict (joined_id) do update set content = excluded.content", [joined_id, content]);
    await db.query("delete from public_banks p using bank_shares s where p.user_id = s.user_id and p.bank_id = s.bank_id and (s.joined_id = $1 or s.content = $2)", [joined_id, content]);
    await db.query("update bank_shares set open = false, reason = 'removed' where joined_id = $1 or content = $2", [joined_id, content]);
  } else {
    await db.query("delete from removed_banks where joined_id = $1", [joined_id]);
  }
  await db.query("commit");
  console.log(action === "remove" ? `${code} 已下架` : `${code} 已恢復；如果之前是下架，作者下次打開網站才會重新共享`);
  await tellCaches([joined_id, ...same.rows.map((row) => row.joined_id)]);
}

await db.connect();
try {
  if (action === "list") await list();
  else if ((action === "restore" || action === "remove") && code) await act();
  else {
    console.error("用法：node scripts/public-banks.mjs [list | restore <代碼> | remove <代碼>] [--dry-run] [--yes]");
    process.exitCode = 1;
  }
} finally {
  await db.end();
}
