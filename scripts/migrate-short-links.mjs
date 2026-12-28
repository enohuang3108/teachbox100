// 把 2026-12 以前存在 Redis 的短連結搬進 Neon，代碼不變、期限從搬的那天起算一年。Redis 只讀不刪，重跑只補還沒搬的。
//   只看有幾條：pnpm share:migrate --dry-run
//   要搬：      DATABASE_URL=... DATA_KEY=... pnpm share:migrate
import pg from "pg";
import { digest, seal } from "../lib/crypt.ts";

const dry = process.argv.includes("--dry-run");
const { KV_REST_API_URL, KV_REST_API_TOKEN, DATABASE_URL, DATA_KEY } = process.env;
const missing = Object.entries({ KV_REST_API_URL, KV_REST_API_TOKEN, ...(!dry && { DATABASE_URL, DATA_KEY }) }).filter(([, value]) => !value).map(([name]) => name);
if (missing.length) {
  console.error(`缺 ${missing.join("、")}`);
  process.exit(1);
}

async function redis(path, body) {
  const res = await fetch(`${KV_REST_API_URL}${path}`, { method: "POST", headers: { Authorization: `Bearer ${KV_REST_API_TOKEN}` }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`Redis ${res.status}`);
  return res.json();
}

const links = [];
let cursor = "0";
do {
  const { result } = await redis("", ["SCAN", cursor, "MATCH", "share:*", "COUNT", "500"]);
  cursor = String(result[0]);
  const keys = result[1].filter((key) => /^share:[A-Za-z0-9]{8}$/.test(key));
  if (!keys.length) continue;
  const values = await redis("/pipeline", keys.map((key) => ["GET", key]));
  keys.forEach((key, i) => {
    const at = values[i].result?.indexOf("#setup=") ?? -1;
    if (at > 0) links.push({ id: key.slice(6), unit: values[i].result.slice(0, at), hash: values[i].result.slice(at + 1) });
  });
} while (cursor !== "0");

const unique = [...new Map(links.map((link) => [link.id, link])).values()];
console.log(`Redis 裡有 ${unique.length} 條短連結，約 ${Math.round(unique.reduce((n, l) => n + l.hash.length, 0) / 1000)} KB`);
if (!dry) {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  let moved = 0;
  try {
    // 全部成功才算數，中途斷線不會只搬一半
    await client.query("begin");
    for (const { id, unit, hash } of unique) {
      const { rowCount } = await client.query(
        "insert into shares (id, unit, digest, payload, expires_at) values ($1, $2, $3, $4, now() + interval '365 days') on conflict (id) do nothing",
        [id, unit, digest(`${unit}#${hash}`), seal(hash, id)],
      );
      moved += rowCount;
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
  console.log(`搬了 ${moved} 條，${unique.length - moved} 條之前就搬過`);
}
