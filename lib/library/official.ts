import "server-only";
import { seal, unseal } from "@/lib/crypt";
import { transaction } from "@/lib/db";
import type { SavedBank } from "@/lib/questions/library";
import { OFFICIAL_USER } from "./public-server";
import { lockUser, settle, type Settled } from "./settle";

/** 公開題庫上顯示的作者 */
const OFFICIAL_NAME = "教學箱子";

/**
 * 把 repo 裡的官方題庫放進共享題庫。跟老師的題庫走同一套：代碼、檢舉、審核、局數都一樣，差別只有作者是官方帳號。
 * 可以重跑：內容沒變的不動，代碼永遠是同一個。回傳寫了哪幾份，與 commit 之後要失效的代碼。
 */
export async function publishOfficial(banks: SavedBank[], { dryRun = false, onProgress = () => {} }: { dryRun?: boolean; onProgress?: (done: number, total: number, title: string) => void } = {}) {
  return transaction(async (query) => {
    const box = (id: string) => `library:${OFFICIAL_USER}:bank:${id}`;
    await lockUser(query, OFFICIAL_USER);
    const { rows } = await query<{ id: string; payload: Uint8Array | null }>("select id, payload from library where user_id = $1 and kind = 'bank'", [OFFICIAL_USER]);
    const had = new Map(rows.map((row) => [row.id, row.payload && unseal(Buffer.from(row.payload), box(row.id))]));
    // 比較新的排前面，所以高年級先放：清單由一年級開始
    const todo = banks.filter((bank) => had.get(bank.id) !== JSON.stringify(bank)).sort((a, b) => (b.grade ?? 0) - (a.grade ?? 0));
    if (dryRun) return { written: todo.map((bank) => bank.title), settled: { codes: [], listed: false } };

    // .invalid 是保留網域，沒有人能用這個信箱登入
    await query(`insert into "user" (id, name, email, "emailVerified", "updatedAt") values ($1, '${OFFICIAL_NAME}', 'official@teachbox100.invalid', false, now()) on conflict (id) do nothing`, [OFFICIAL_USER]);
    const { rows: named } = await query("insert into authors (user_id, name) values ($1, $2) on conflict (user_id) do update set name = excluded.name where authors.name <> excluded.name returning name", [OFFICIAL_USER, OFFICIAL_NAME]);
    const settled: Settled = { codes: [], listed: false };
    for (const [i, bank] of todo.entries()) {
      onProgress(i + 1, todo.length, bank.title);
      await query(
        `insert into library (user_id, kind, id, payload, updated_at) values ($1, 'bank', $2, $3, $4)
         on conflict (user_id, kind, id) do update set payload = excluded.payload, updated_at = excluded.updated_at, rev = nextval('library_rev')`,
        [OFFICIAL_USER, bank.id, seal(JSON.stringify(bank), box(bank.id)), Date.now()],
      );
      // 預設是只有自己：先有代碼，再說要公開
      await settle(query, OFFICIAL_USER, [bank.id]);
      await query("update bank_shares set choice = 'share' where user_id = $1 and bank_id = $2", [OFFICIAL_USER, bank.id]);
      settled.codes.push(...(await settle(query, OFFICIAL_USER, [bank.id])).codes);
      settled.listed = true;
    }
    // 名字也是別人看得到的：換了名字，沒改內容的那幾份也是新版本
    if (named.length && had.size) {
      const { codes, listed } = await settle(query, OFFICIAL_USER, null);
      settled.codes = [...new Set([...settled.codes, ...codes])];
      settled.listed ||= listed;
    }
    // 發佈就是看過了：別人複製官方題目再放壞內容，下架那一份時不會連帶停用官方的。已經先停用的不動
    await query("insert into reviewed_versions (seen, state) select seen, 'approved' from bank_shares where user_id = $1 and open on conflict (seen) do nothing", [OFFICIAL_USER]);
    return { written: todo.map((bank) => bank.title), settled };
  });
}
