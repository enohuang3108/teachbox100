#!/usr/bin/env node
/**
 * 處理被檢舉的共享題庫。讀 .env.local 的 DATABASE_URL、Redis 與 DATA_KEY；要看別的資料庫就在前面加 DATABASE_URL=…
 *   node scripts/public-banks.mjs                  列出還沒處理的檢舉、已隱藏與已下架的
 *   node scripts/public-banks.mjs show <代碼>       看被檢舉那份的全部題目（要 DATA_KEY；沒人檢舉的不能看）
 *   node scripts/public-banks.mjs restore <代碼>    沒問題：放回共享題庫，這一版不再因為檢舉隱藏；作者改過就重新算
 *   node scripts/public-banks.mjs remove <代碼>     有問題：下架
 *   作者刪掉題庫或帳號的沒有代碼，用列出來的 from-… 代替
 *   加 --dry-run 只看會動到什麼；沒有終端機可以回答確認時加 --yes
 *
 * 下架：共享題庫與代碼都停用，別的老師加入的那份在他們下次連上時移除，同樣內容的副本不能再共享；作者的原稿還在他的帳號裡。
 * 下架後恢復：作者下次同步就能再共享，新的人可以加入；已經被移除的不會自動回來。
 */
import { Redis } from "@upstash/redis";
import { createDecipheriv, hkdfSync } from "node:crypto";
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
const [action = "list", target = ""] = args.filter((a) => !a.startsWith("--"));
const REASONS = { privacy: "個資", copyright: "版權", unfit: "不適合學生", wrong: "錯很多" };
const STATES = { hidden: "已隱藏", removed: "已下架" };
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });

/** 資料庫來的字都是別人打的：控制字元能改寫終端機畫面，左右翻轉能讓人看錯，印之前一律拿掉 */
const safe = (text) => String(text ?? "").replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, " ");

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
    `select s.code, b.state, p.title, p.sample, a.name, r.reasons
     from bank_shares s
     left join lateral (select max(state) as state from blocked_banks where joined_id = s.joined_id) b on true
     left join lateral (select array_agg(reason order by created_at) as reasons from bank_reports where user_id = s.user_id and bank_id = s.bank_id and not handled) r on true
     left join public_banks p on p.user_id = s.user_id and p.bank_id = s.bank_id
     left join authors a on a.user_id = s.user_id
     where b.state is not null or r.reasons is not null
     order by b.state = 'removed', cardinality(r.reasons) desc nulls last`,
  );
  for (const { code, state, title, sample, name, reasons } of rows) {
    console.log(`${code}  ${STATES[state] ?? "共享中"}  ${title === null ? "（現在沒有共享）" : safe(title)}  ${safe(name) || "（沒留名字）"}  檢舉：${reasons?.map((r) => REASONS[r] ?? safe(r)).join("、") || "無"}`);
    for (const q of sample ?? []) console.log(`        ${safe(q.text)}`);
  }
  // 作者刪掉了，只剩雜湊；同樣的內容還是擋著
  const left = await db.query("select b.joined_id, max(b.state) as state from blocked_banks b where not exists (select 1 from bank_shares s where s.joined_id = b.joined_id) group by b.joined_id");
  for (const { joined_id, state } of left.rows) console.log(`${joined_id}  ${STATES[state]}  （作者已刪除，只剩內容的雜湊）`);
  console.log(`共 ${rows.length + left.rows.length} 份`);
}

async function show() {
  const { rows } = await db.query(
    `select l.payload, s.user_id, s.bank_id, encode(s.seen, 'hex') as seen from bank_shares s join library l on l.user_id = s.user_id and l.kind = 'bank' and l.id = s.bank_id
     where s.code = $1 and l.payload is not null
       and (exists (select 1 from bank_reports r where r.user_id = s.user_id and r.bank_id = s.bank_id) or exists (select 1 from blocked_banks b where b.joined_id = s.joined_id))`,
    [target.toUpperCase()],
  );
  if (!rows[0]) throw new Error(`${target} 沒有人檢舉過，或已經刪除`);
  // 跟 lib/crypt.ts 的 unseal 一樣
  const { payload, user_id, bank_id, seen } = rows[0];
  const key = Buffer.from(hkdfSync("sha256", Buffer.from(process.env.DATA_KEY ?? "", "base64"), "", "teachbox100:seal", 32));
  const open = createDecipheriv("aes-256-gcm", key, payload.subarray(1, 13), { authTagLength: 16 }).setAAD(Buffer.from(`library:${user_id}:bank:${bank_id}`)).setAuthTag(payload.subarray(13, 29));
  const bank = JSON.parse(Buffer.concat([open.update(payload.subarray(29)), open.final()]).toString("utf8"));
  console.log(`${safe(bank.title)}（版本 ${seen.slice(0, 8)}）`);
  for (const [i, q] of bank.questions.entries()) console.log(`${i + 1}. ${safe(q.text)}  ${(q.options ?? []).map(safe).join("／")}  答：${safe(q.answer)}${q.explanation ? `  解析：${safe(q.explanation)}` : ""}${bank.off.includes(q.id) ? "  （停用）" : ""}`);
}

async function act() {
  await db.query("begin");
  const found = await db.query("select user_id, bank_id, joined_id, content, seen, plays from bank_shares where code = $1 or joined_id = $2 for update", [target.toUpperCase(), target]);
  const bank = found.rows[0];
  const joined_id = bank?.joined_id ?? target;
  const blocked = await db.query("select content from blocked_banks where joined_id = $1", [joined_id]);
  if (!bank && !blocked.rowCount) throw new Error(`找不到 ${target}`);
  const mine = [bank?.user_id ?? "", bank?.bank_id ?? ""];
  const reported = await db.query("select distinct content from bank_reports where user_id = $1 and bank_id = $2", mine);
  const contents = [bank?.content, ...blocked.rows.map((row) => row.content), ...reported.rows.map((row) => row.content)].filter(Boolean);
  const joined = await db.query("select count(*)::int as n from library where kind = 'bank' and id = $1 and payload is not null", [joined_id]);
  const same = await db.query("select joined_id from bank_shares where content = any($1::bytea[]) and joined_id <> $2 and (open or reason = 'hidden')", [contents, joined_id]);
  console.log(`${target}：${bank ? `玩過 ${bank.plays} 局，版本 ${bank.seen?.toString("hex").slice(0, 8)}，` : "作者已刪除，"}${joined.rows[0].n} 個登入的老師加入過（沒登入的不知道有幾個），另外 ${same.rowCount} 份內容一樣`);
  if (flag("--dry-run")) {
    console.log(`--dry-run：沒有${action === "remove" ? "下架" : "恢復"}`);
    return db.query("rollback");
  }
  if (!(await confirmed(action === "remove" ? "下架後，別的老師加入的那份會一起移除，恢復也不會自動回來。確定？" : "放回去？"))) {
    console.log("沒有動");
    return db.query("rollback");
  }
  await db.query("update bank_reports set handled = true where user_id = $1 and bank_id = $2", mine);
  if (action === "remove") {
    await db.query("insert into blocked_banks (joined_id, content, state) select $1, content, 'removed' from unnest($2::bytea[]) as t (content) on conflict (joined_id, content) do update set state = 'removed'", [joined_id, contents]);
    // 同內容的別份：之前放行過的也一起
    await db.query("delete from approved_banks where seen in (select seen from bank_shares where content = any($1::bytea[]))", [contents]);
    await db.query("delete from public_banks p using bank_shares s where p.user_id = s.user_id and p.bank_id = s.bank_id and (s.joined_id = $1 or s.content = any($2::bytea[]))", [joined_id, contents]);
    await db.query("update bank_shares set open = false, reason = 'removed' where joined_id = $1 or content = any($2::bytea[])", [joined_id, contents]);
  } else {
    if (bank?.seen) await db.query("insert into approved_banks (seen) values ($1) on conflict do nothing", [bank.seen]);
    await db.query("delete from blocked_banks where joined_id = $1 or (state = 'hidden' and content = any($2::bytea[]))", [joined_id, contents]);
    // 還有公開那一列的，就是沒有別的原因不能共享：馬上放回去
    await db.query(
      `update bank_shares s set open = true, reason = null from public_banks p
       where p.user_id = s.user_id and p.bank_id = s.bank_id and s.reason = 'hidden'
         and not exists (select 1 from blocked_banks b where b.joined_id = s.joined_id or b.content = s.content)`,
    );
  }
  await db.query("commit");
  console.log(action === "remove" ? `${target} 已下架` : `${target} 已恢復；如果之前是下架，作者下次打開網站才會重新共享`);
  await tellCaches([joined_id, ...same.rows.map((row) => row.joined_id)]);
}

await db.connect();
try {
  if (action === "list") await list();
  else if (action === "show" && target) await show();
  else if ((action === "restore" || action === "remove") && target) await act();
  else {
    console.error("用法：node scripts/public-banks.mjs [list | show <代碼> | restore <代碼> | remove <代碼>] [--dry-run] [--yes]");
    process.exitCode = 1;
  }
} catch (error) {
  // 資料庫的錯誤訊息也可能帶到內容
  console.error(safe(error.message));
  process.exitCode = 1;
} finally {
  await db.end();
}
