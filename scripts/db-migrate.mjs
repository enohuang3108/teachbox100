// 把 db/migrations 裡還沒跑過的 .sql 依檔名順序套用：DATABASE_URL=... pnpm db:migrate
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.error("缺 DATABASE_URL");
  process.exit(1);
}
const dir = new URL("../db/migrations/", import.meta.url);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("begin");
  // 兩個人同時跑時，後到的等前一個跑完
  await client.query("select pg_advisory_xact_lock(100)");
  await client.query("create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await client.query("select name from migrations")).rows.map((row) => row.name));
  const files = (await readdir(dir)).filter((name) => name.endsWith(".sql") && !done.has(name)).sort();
  for (const name of files) {
    await client.query(await readFile(new URL(name, dir), "utf8"));
    await client.query("insert into migrations (name) values ($1)", [name]);
    console.log(`套用 ${name}`);
  }
  await client.query("commit");
  if (!files.length) console.log("沒有新的 migration");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
