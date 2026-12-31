#!/usr/bin/env node
/**
 * 還原演練：拿一份從 Google Drive 下載的備份，真的還原一次，確認有事時救得回來。用法在 docs/backup.md。
 *   op run --env-file .env.op -- pnpm -s db:drill [備份檔]     沒給檔案就用「下載」裡最新的一份
 *
 * 全部在這台電腦的臨時資料庫做，不會連到正式資料庫；做完資料庫與解開的檔案都會刪掉。
 */
import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdtempSync, openSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { unseal } from "../../lib/crypt.ts";

const begun = Date.now(), NAME = `teachbox100-drill-${process.pid}`, dir = mkdtempSync(join(tmpdir(), "teachbox100-drill-"));
const clean = () => {
  spawnSync("docker", ["rm", "-f", NAME], { stdio: "ignore" });
  rmSync(dir, { recursive: true, force: true });
};
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (clean(), process.exit(130)));
const step = (text) => console.log(`✓ ${text}`);

function newest() {
  const from = join(homedir(), "Downloads");
  const found = readdirSync(from).filter((name) => /^\d{4}-\d{2}-\d{2}-\d{6}\.dump\.age$/.test(name)).sort().at(-1);
  if (!found) throw new Error("「下載」裡沒有備份檔。先到 Google Drive 的 teachbox100-backup 下載最新的 .dump.age");
  return join(from, found);
}

/** 用每一筆自己的位置去解，解得開代表內容沒壞、DATA_KEY 也對 */
async function readable(db, name, sql, context) {
  const { rows } = await db.query(sql);
  const broken = rows.filter((row) => {
    try {
      unseal(row.payload, context(row));
      return false;
    } catch {
      return true;
    }
  }).length;
  if (broken) throw new Error(`${name}有 ${broken}／${rows.length} 筆解不開：DATA_KEY 不是當時那一把，或內容壞了`);
  step(`${name} ${rows.length} 筆都解得開`);
}

async function drill() {
  if (!process.env.DATA_KEY) throw new Error("缺 DATA_KEY，照 docs/backup.md 的指令跑");
  if (spawnSync("docker", ["info"], { stdio: "ignore" }).status !== 0) throw new Error("Docker 沒有開，先打開 Docker Desktop 再跑一次");
  const file = process.argv[2] ?? newest(), dump = join(dir, "db.dump");
  if (!existsSync(file)) throw new Error(`找不到 ${file}`);
  console.log(`演練用的備份：${basename(file)}`);

  // 私鑰只在記憶體裡經過，不寫進檔案
  const key = process.env.BACKUP_KEY_FILE ? execFileSync("cat", [process.env.BACKUP_KEY_FILE]) : execFileSync("op", ["document", "get", "teachbox100 備份鑰匙"], { stdio: ["inherit", "pipe", "inherit"] });
  if (spawnSync("age", ["-d", "-i", "-", "-o", dump, file], { input: key, stdio: ["pipe", "inherit", "inherit"] }).status !== 0) throw new Error("解不開，私鑰不對或檔案沒下載完");
  step("用 1Password 的私鑰解開了");

  // 備份檔自己記著當時的資料庫版本
  const read = (command) => {
    const input = openSync(dump, "r");
    try {
      return execFileSync("docker", command, { stdio: [input, "pipe", "pipe"], encoding: "utf8" });
    } finally {
      closeSync(input);
    }
  };
  const major = read(["run", "--rm", "-i", "postgres:18", "pg_restore", "-l"]).match(/Dumped from database version: (\d+)/)?.[1];
  if (!major) throw new Error("看不出備份檔的資料庫版本");
  execFileSync("docker", ["run", "-d", "--rm", "--name", NAME, "-p", "127.0.0.1::5432", "--tmpfs", "/drill", "-e", "PGDATA=/drill/data", "-e", "POSTGRES_PASSWORD=drill", `postgres:${major}`], { stdio: "ignore" });
  for (let i = 0; spawnSync("docker", ["exec", NAME, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"], { stdio: "ignore" }).status !== 0; i++) {
    if (i > 60) throw new Error("臨時的資料庫開不起來");
    await new Promise((done) => setTimeout(done, 500));
  }
  execFileSync("docker", ["exec", NAME, "psql", "-U", "postgres", "-qc", "drop schema public"], { stdio: "ignore" });
  read(["exec", "-i", NAME, "pg_restore", "--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction", "-U", "postgres", "-d", "postgres"]);
  step(`還原到臨時的 Postgres ${major}`);

  const port = execFileSync("docker", ["port", NAME, "5432/tcp"], { encoding: "utf8" }).trim().split(":").at(-1);
  const url = `postgres://postgres:drill@127.0.0.1:${port}/postgres`;
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  try {
    const { rows: tables } = await db.query("select tablename as name from pg_tables where schemaname = 'public' order by 1");
    const found = {};
    for (const { name } of tables) found[name] = Number((await db.query(`select count(*) from ${pg.escapeIdentifier(name)}`)).rows[0].count);
    console.table(found);
    if (!found.user || !found.library) throw new Error("沒有帳號或題庫，這份備份不能用");
    await readable(db, "題庫、名單與課程", "select user_id, kind, id, payload from library where payload is not null", (row) => `library:${row.user_id}:${row.kind}:${row.id}`);
    // 0014 之前的備份沒有這一欄
    const { rows: held } = await db.query("select 1 from information_schema.columns where table_name = 'bank_shares' and column_name = 'published'");
    if (held.length) await readable(db, "給別人看的舊版題庫", "select user_id, bank_id, published as payload from bank_shares where published is not null", (row) => `library:${row.user_id}:bank:${row.bank_id}`);
    await readable(db, "分享連結", "select id, payload from shares", (row) => row.id);
  } finally {
    await db.end();
  }
  // 正式資料庫還沒套的 migration，先在這份真的資料上試一次
  const migrated = execFileSync("node", [fileURLToPath(new URL("../db-migrate.mjs", import.meta.url))], { env: { ...process.env, DATABASE_URL: url }, encoding: "utf8" }).trim();
  step(`資料庫更新在這份資料上跑得過：${migrated.replaceAll("\n", "、")}`);
  console.log(`\n演練成功，花了 ${Math.round((Date.now() - begun) / 1000)} 秒。把日期記進 docs/backup.md 的演練紀錄，再把下載的檔案刪掉：\nrm "${file}"`);
}

try {
  await drill();
} catch (error) {
  console.error(`✗ ${error.stderr || error.message}`);
  process.exitCode = 1;
} finally {
  clean();
}
