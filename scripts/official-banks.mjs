#!/usr/bin/env node
/**
 * 把 content/banks 的 108 課綱題庫放進公開題庫，或更新已經放進去的。讀 .env.local 的 DATABASE_URL、DATA_KEY 與 Redis。
 *   node scripts/official-banks.mjs --dry-run   只列出會寫哪幾份
 *   node scripts/official-banks.mjs             寫進去；沒變的不動，代碼不變
 *   node scripts/official-banks.mjs <資料夾>     題庫檔在別的地方
 */
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { esbuild } from "./launcher/esbuild.mjs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
for (const name of ["DATABASE_URL", "DATA_KEY"])
  if (!process.env[name]) {
    console.error(`缺 ${name}`);
    process.exit(1);
  }
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const dir = args.find((a) => !a.startsWith("--")) ?? "content/banks";

// 用網站自己的規則寫，不另外抄一份；@/ 的路徑 node 看不懂，先包起來
const bundle = `scripts/.official-banks-${process.pid}.mjs`;
let site;
try {
  await esbuild.build({
    stdin: {
      contents: `export { publishOfficial } from "@/lib/library/official"; export { isBank, MAX_ITEM_BYTES } from "@/lib/library/items"; export { joinedId } from "@/lib/library/joined-id";
        export { noteChanged } from "@/lib/short-link"; export { db } from "@/lib/db"; export { unseal } from "@/lib/crypt";`,
      resolveDir: ".",
    },
    outfile: bundle, bundle: true, format: "esm", platform: "node", packages: "external", tsconfig: "tsconfig.json", logLevel: "error",
  });
  // server-only 只有在 react-server 條件下是空的
  const { registerHooks } = await import("node:module");
  registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : name === "next/cache" ? next("next/cache.js", context) : next(name, context)) });
  site = await import(`../${bundle}`);
} finally {
  rmSync(bundle, { force: true });
}

const banks = readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "catalog.json").map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
const bad = banks.filter((bank) => !site.isBank(bank) || Buffer.byteLength(JSON.stringify(bank)) > site.MAX_ITEM_BYTES);
if (!banks.length || bad.length) {
  console.error(bad.length ? `格式不對：${bad.map((b) => b?.id).join("、")}` : `${dir} 裡沒有題庫`);
  process.exit(1);
}
try {
  // 金鑰拿錯的話，寫進去的網站解不開。拿資料庫裡現有的一筆試解，解不開就不寫
  const { rows } = await site.db().query("select id, payload from shares order by expires_at desc limit 1");
  if (rows.length)
    try {
      site.unseal(Buffer.from(rows[0].payload), rows[0].id);
    } catch {
      console.error("DATA_KEY 跟網站用的不一樣，沒有寫任何東西");
      process.exit(1);
    }
  else console.log("資料庫裡沒有分享連結可以比對 DATA_KEY，請自己確認拿對了");
  const { written, settled: { codes } } = await site.publishOfficial(banks, {
    dryRun,
    // 每份要跟資料庫來回十幾次，全部重寫要好幾分鐘
    onProgress: (done, total, title) => console.log(`第 ${done}／${total} 份　${title}`),
  });
  if (!dryRun && written.length) console.log("全部存進資料庫了");
  console.log(`${dryRun ? "會寫" : "寫好"} ${written.length} 份，${banks.length - written.length} 份沒變\n${written.map((title) => `  ${title}`).join("\n")}`);
  if (codes.length) {
    if (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL) await site.noteChanged(["public-banks", ...codes.map(site.joinedId)]);
    else console.log("沒有 Redis 設定：代碼最慢 1 小時、公開題庫最慢 30 分鐘後更新");
  }
} finally {
  await site.db().end();
}
