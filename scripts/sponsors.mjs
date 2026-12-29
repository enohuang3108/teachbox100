#!/usr/bin/env node
/**
 * 看贊助名單、拿掉不適合公開的名字（小人還在，只是頭上沒有字；紀錄也還在）。讀 .env.local 的 Redis。
 *   node scripts/sponsors.mjs                         正式站的名單
 *   node scripts/sponsors.mjs hide <訂單編號>          拿掉這個名字（同名的每一筆一起）；show 放回來。畫面最慢 5 分鐘後更新
 *   node scripts/sponsors.mjs --env preview …         beta 站（development 是本機）
 */
import { Redis } from "@upstash/redis";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2), at = args.indexOf("--env");
const env = at < 0 ? "production" : args.splice(at, 2)[1];
const [action = "list", id] = args, key = `sponsor:${env}:wall`;
const redis = new Redis({ url: process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL, token: process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN });

if (action === "list") {
  const all = Object.entries((await redis.hgetall(key)) ?? {}).sort(([, a], [, b]) => b.at - a.at);
  for (const [order, s] of all) console.log(order, new Date(s.at).toLocaleString("zh-TW"), `${s.cups} 杯`, s.name || "（沒留名字）", s.hidden ? "［已藏］" : "");
  console.log(`共 ${all.length} 筆、${all.reduce((n, [, s]) => n + s.cups, 0)} 杯（${env}）`);
} else if ((action === "hide" || action === "show") && id) {
  const entry = await redis.hget(key, id);
  if (!entry) throw new Error(`找不到 ${id}（${env}）`);
  // 同名在畫面上是同一個人，只藏一筆的話名字還在
  const same = Object.entries(await redis.hgetall(key)).filter(([order, s]) => order === id || (entry.name && s.name.toLowerCase() === entry.name.toLowerCase()));
  await redis.hset(key, Object.fromEntries(same.map(([order, s]) => [order, { ...s, hidden: action === "hide" }])));
  console.log(`${entry.name}（${same.length} 筆）：${action === "hide" ? "已藏起來" : "已放回來"}`);
} else {
  console.error("用法：node scripts/sponsors.mjs [--env preview] [list | hide <訂單編號> | show <訂單編號>]");
  process.exitCode = 1;
}
