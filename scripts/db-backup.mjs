#!/usr/bin/env node
/**
 * 把整個資料庫（老師的帳號、題庫、名單、課程、分享連結、贊助名單）存到這台電腦，要開著 Docker。
 *   DATABASE_URL=… pnpm db:backup              存到 ~/teachbox100-backups/，再還原到臨時的資料庫確認打得開，列出每張表幾筆
 *   DATABASE_URL=… pnpm db:restore <備份檔>     還原到空的資料庫；裡面已經有表就停下來，不會蓋掉
 *
 * 完整步驟在 docs/backup.md。
 * 不含登入中的紀錄（拿到檔案的人不能冒用），還原後老師要重新登入。
 * 題庫與名單是加密的，還原後要用同一把 DATA_KEY 才讀得出來；它不在備份裡，另外收好。
 * 超過 30 天的舊備份會自動刪掉，隱私權說明是這樣寫的；Neon 的手動快照也要自己在 30 天內換掉。
 * 檔案有老師的信箱：放在 repo 外面，只有自己讀得到，不要傳給別人。
 */
import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const [action, file] = process.argv.slice(2);
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
if (!["backup", "restore"].includes(action) || (action === "restore" && !file)) stop("用法：pnpm db:backup，或 pnpm db:restore <備份檔>");
if (!process.env.DATABASE_URL) stop("缺 DATABASE_URL");
if (file && !existsSync(file)) stop(`找不到 ${file}`);
if (spawnSync("docker", ["info"], { stdio: "ignore" }).status !== 0) stop("Docker 沒有開，先打開 Docker Desktop 再跑一次");

/** 隱私權說明寫備份最多留 30 天（app/privacy/page.tsx），改了兩邊一起改 */
const KEEP_DAYS = 30;

/** 臨時資料庫的名字，用完就刪 */
const CHECK = `teachbox100-backup-check-${process.pid}`;

// 連線池（-pooler）不能用來備份，換成直接連線
const direct = new URL(process.env.DATABASE_URL);
direct.hostname = direct.hostname.replace("-pooler.", ".");
// Docker 裡的 localhost 是它自己
const inside = new URL(direct);
if (["localhost", "127.0.0.1"].includes(inside.hostname)) inside.hostname = "host.docker.internal";

/** 工具的版本要跟資料庫一樣；連線字串走環境變數，不出現在指令裡 */
const tool = (major, command, stdio) => {
  const { status } = spawnSync("docker", ["run", "--rm", "-i", "-e", "TARGET", `postgres:${major}`, "sh", "-c", command], { stdio, env: { ...process.env, TARGET: inside.href } });
  if (status !== 0) throw new Error("沒有完成，原因在上面");
};
const connect = async (connectionString) => {
  const client = new pg.Client({ connectionString });
  await client.connect();
  return client;
};
const tablesOf = async (client) => (await client.query("select tablename as name from pg_tables where schemaname = 'public' order by 1")).rows.map((row) => row.name);
async function counts(client) {
  const found = {};
  for (const name of await tablesOf(client)) found[name] = Number((await client.query(`select count(*) from ${pg.escapeIdentifier(name)}`)).rows[0].count);
  return found;
}
const majorOf = async (client) => Math.floor(Number((await client.query("show server_version_num")).rows[0].server_version_num) / 10_000);
const RESTORE = "pg_restore --no-owner --no-privileges --exit-on-error --single-transaction";
const SKIPPED = ["session", "verification"];

async function backup() {
  const source = await connect(direct.href);
  const major = await majorOf(source), before = await counts(source);
  await source.end();
  if (!Object.keys(before).length) throw new Error("這個資料庫是空的，沒有東西可以備份");

  const dir = join(homedir(), "teachbox100-backups");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stamp = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 19).replace("T", "-").replaceAll(":", "");
  const path = join(dir, `${stamp}.dump`), part = `${path}.part`;
  const out = openSync(part, "wx", 0o600);
  try {
    tool(major, `pg_dump --format=custom --schema=public --no-owner --no-privileges ${SKIPPED.map((name) => `--exclude-table-data=public.${name}`).join(" ")} --dbname="$TARGET"`, ["ignore", out, "inherit"]);
    closeSync(out);
    const restored = await check(major, part);
    const lost = Object.keys(before).filter((name) => !(name in restored) || (before[name] > 0 && restored[name] === 0 && !SKIPPED.includes(name)));
    if (lost.length) throw new Error(`備份裡少了 ${lost.join("、")}`);
    renameSync(part, path);
    const old = prune(dir);
    // 筆數可能差一點：備份途中老師還在存東西
    console.table(Object.fromEntries(Object.keys(before).map((name) => [name, { 資料庫: before[name], 備份: SKIPPED.includes(name) ? "不備份" : restored[name] }])));
    console.log(`備份好了，也確認還原得回來：${path}（${Math.ceil(statSync(path).size / 1024)} KB）\nDATA_KEY 不在裡面，確定 1Password 有存。`);
    if (old.length) console.log(`刪掉超過 ${KEEP_DAYS} 天的舊備份：${old.join("、")}`);
  } catch (error) {
    rmSync(part, { force: true });
    throw error;
  }
}

/** 只刪這支指令自己存的、檔名日期超過期限的；有新的一份存好才會跑到這裡 */
function prune(dir) {
  const old = readdirSync(dir).filter((name) => {
    const [, day, h, m, s] = name.match(/^(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})\.dump$/) ?? [];
    return day && Date.now() - Date.parse(`${day}T${h}:${m}:${s}+08:00`) > KEEP_DAYS * 86_400_000;
  });
  for (const name of old) rmSync(join(dir, name));
  return old;
}

/** 還原到臨時的資料庫，數每張表幾筆 */
async function check(major, path) {
  const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
  try {
    // 不開對外的連接埠，資料也不寫進硬碟
    docker("run", "-d", "--rm", "--name", CHECK, "--network", "none", "--tmpfs", "/check", "-e", "PGDATA=/check/data", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", `postgres:${major}`);
    // 第一次啟動會先用 socket 開一次再重開；走 TCP 才是真的好了
    for (let i = 0; spawnSync("docker", ["exec", CHECK, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"], { stdio: "ignore" }).status !== 0; i++) {
      if (i > 60) throw new Error("臨時的資料庫開不起來");
      await new Promise((done) => setTimeout(done, 500));
    }
    docker("exec", CHECK, "psql", "-U", "postgres", "-qc", "drop schema public");
    const input = openSync(path, "r");
    const { status } = spawnSync("docker", ["exec", "-i", CHECK, "sh", "-c", `${RESTORE} -U postgres -d postgres`], { stdio: [input, "inherit", "inherit"] });
    closeSync(input);
    if (status !== 0) throw new Error("備份檔還原不回來，原因在上面");
    const sql = "select coalesce(json_object_agg(tablename, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', tablename), false, true, '')))[1]::text::int), '{}') from pg_tables where schemaname = 'public'";
    return JSON.parse(docker("exec", CHECK, "psql", "-U", "postgres", "-Atc", sql));
  } finally {
    spawnSync("docker", ["rm", "-f", CHECK], { stdio: "ignore" });
  }
}

async function restore() {
  const head = Buffer.alloc(5), input = openSync(file, "r");
  readSync(input, head, 0, 5, 0);
  if (head.toString() !== "PGDMP") throw new Error("這不是 pnpm db:backup 存的檔案");
  const target = await connect(direct.href);
  try {
    if ((await tablesOf(target)).length) throw new Error("這個資料庫裡已經有資料，沒有動它。先在 Neon 建一個空的資料庫，再還原到那裡");
    const major = await majorOf(target);
    // 新資料庫自己帶一個空的 public，備份裡也有一個
    await target.query("drop schema if exists public");
    try {
      tool(major, `${RESTORE} --dbname="$TARGET"`, [input, "inherit", "inherit"]);
    } catch (error) {
      await target.query("create schema if not exists public");
      throw error;
    }
    console.table(await counts(target));
    console.log("還原好了。網站要換成這個資料庫的連線字串才會用到，DATA_KEY 要跟以前同一把。");
  } finally {
    closeSync(input);
    await target.end();
  }
}

await (action === "backup" ? backup() : restore()).catch((error) => stop(error.message));
