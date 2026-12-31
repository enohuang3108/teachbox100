#!/usr/bin/env node
/**
 * 看贊助名單、拿掉不適合公開的名字（小人還在，只是頭上沒有字；紀錄也還在）。讀 .env.local 的 DATABASE_URL；看別的資料庫就在前面加 DATABASE_URL=…
 *   node scripts/sponsors.mjs                         正式站的名單
 *   node scripts/sponsors.mjs hide <訂單編號>          拿掉這個名字（同名的每一筆一起）；show 放回來。畫面最慢 30 分鐘後更新
 *   node scripts/sponsors.mjs --env preview …         beta 站（development 是本機）
 * 付款那一刻資料庫連不上的，要等有人打開贊助頁才會補進來。
 */
import { existsSync } from "node:fs";
import pg from "pg";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) {
  console.error("缺 DATABASE_URL");
  process.exit(1);
}
const args = process.argv.slice(2), at = args.indexOf("--env");
const env = at < 0 ? "production" : args.splice(at, 2)[1];
const [action = "list", id] = args;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  if (action === "list") {
    const { rows } = await db.query("select * from sponsors where env = $1 order by paid_at desc", [env]);
    for (const s of rows) console.log(s.order_id, s.paid_at.toLocaleString("zh-TW"), `${s.cups} 杯`, s.name || "（沒留名字）", s.hidden ? "［已藏］" : "");
    console.log(`共 ${rows.length} 筆、${rows.reduce((n, s) => n + s.cups, 0)} 杯（${env}）`);
  } else if ((action === "hide" || action === "show") && id) {
    // 同名在畫面上是同一個人，只藏一筆的話名字還在
    const { rows } = await db.query(
      `update sponsors s set hidden = $3 from sponsors picked
       where picked.order_id = $1 and picked.env = $2 and s.env = $2
         and (s.order_id = picked.order_id or (picked.name <> '' and lower(s.name) = lower(picked.name)))
       returning picked.name`,
      [id, env, action === "hide"],
    );
    if (!rows.length) throw new Error(`找不到 ${id}（${env}）`);
    console.log(`${rows[0].name || "（沒留名字）"}（${rows.length} 筆）：${action === "hide" ? "已藏起來" : "已放回來"}`);
  } else {
    console.error("用法：node scripts/sponsors.mjs [--env preview] [list | hide <訂單編號> | show <訂單編號>]");
    process.exitCode = 1;
  }
} finally {
  await db.end();
}
