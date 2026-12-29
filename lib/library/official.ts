import "server-only";
import { seal, unseal } from "@/lib/crypt";
import { transaction } from "@/lib/db";
import type { SavedBank } from "@/lib/questions/library";
import { OFFICIAL_USER } from "./public-server";
import { lockUser, settle } from "./settle";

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
    if (dryRun) return { written: todo.map((bank) => bank.title), codes: [] };

    // .invalid 是保留網域，沒有人能用這個信箱登入
    await query(`insert into "user" (id, name, email, "emailVerified", "updatedAt") values ($1, 'TeachBox100', 'official@teachbox100.invalid', false, now()) on conflict (id) do nothing`, [OFFICIAL_USER]);
    await query("insert into authors (user_id, name, by_default) values ($1, 'TeachBox100', true) on conflict (user_id) do nothing", [OFFICIAL_USER]);
    const codes: string[] = [];
    for (const [i, bank] of todo.entries()) {
      onProgress(i + 1, todo.length, bank.title);
      await query(
        `insert into library (user_id, kind, id, payload, updated_at) values ($1, 'bank', $2, $3, $4)
         on conflict (user_id, kind, id) do update set payload = excluded.payload, updated_at = excluded.updated_at, rev = nextval('library_rev')`,
        [OFFICIAL_USER, bank.id, seal(JSON.stringify(bank), box(bank.id)), Date.now()],
      );
      codes.push(...(await settle(query, OFFICIAL_USER, [bank.id])));
    }
    // 發佈就是看過了：檢舉照樣記下來，但三個人串通也不能把官方題庫藏起來。已經下架的不動
    await query("insert into reviewed_versions (seen, state) select seen, 'approved' from bank_shares where user_id = $1 and seen is not null on conflict (seen) do nothing", [OFFICIAL_USER]);
    // 已經被藏起來的跟著恢復
    codes.push(...(await settle(query, OFFICIAL_USER, [])));
    return { written: todo.map((bank) => bank.title), codes: [...new Set(codes)] };
  });
}
