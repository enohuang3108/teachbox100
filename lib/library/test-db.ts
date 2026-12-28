// 測試共用：真的 Postgres（PGlite）加上跟 /api/library 一樣的同步順序
import { PGlite } from "@electric-sql/pglite";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { vi } from "vitest";
import { plays, resetCache } from "./cache-mock";
import type { Change, DevicePlays } from "./items";

export const pg = new PGlite();
export const query = vi.fn((sql: string, params?: unknown[]) => pg.query(sql, params));
export const db = () => ({ query });
export const transaction = (run: (query: unknown) => unknown) => pg.transaction((tx) => run((sql: string, params?: unknown[]) => tx.query(sql, params)) as Promise<unknown>);

export async function migrate() {
  // 0003 由別的分支加，這裡不能依賴它
  for (const name of ["0002_accounts", "0004_bank_codes", "0005_public_banks"]) await pg.exec(await readFile(`db/migrations/${name}.sql`, "utf8"));
}
/** 每個人都回答過「題庫預設共享」 */
export async function reset() {
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  resetCache();
  plays.claimed = false;
  plays.buckets.clear();
  await pg.exec(`delete from "user"; delete from removed_banks; delete from play_batches;
    insert into "user" (id, name, email, "emailVerified") select 'u' || n, '王大明', n || '@x', true from generate_series(1, 6) n;
    insert into authors (user_id, by_default) select id, true from "user"`);
}

export const T = 1_700_000_000_000;
export const q = (id: string, difficulty: "easy" | "hard" = "easy") => ({ id, type: "boolean" as const, text: `題目${id}`, answer: "是", difficulty });
/** 內容照 id 不同，才不會被當成同一份 */
export const bank = (id: string, at = T, more: object = {}): Change => ({ kind: "bank", id, updatedAt: at, data: { id, title: id, questions: [1, 2, 3, 4, 5].map((n) => q(`${id}${n}`)), off: [], updatedAt: at, ...more } });
export const roster = (names: string[], at = T): Change => ({ kind: "roster", id: "r", updatedAt: at, data: { id: "r", title: "三年二班", names, updatedAt: at } });
export const gone = (id: string, at: number): Change => ({ kind: "bank", id, updatedAt: at, data: null });

export async function sync(user: string, changes: Change[] = [], { cursor = 0, sent }: { cursor?: number; sent?: DevicePlays } = {}) {
  const { syncLibrary } = await import("./server");
  const { forgetShared, readSharing, settleChanges } = await import("./sharing");
  const { addMine } = await import("./plays");
  let settled = { codes: [] as string[], dropped: [] as string[] };
  const synced = await syncLibrary(user, { cursor, changes }, async (run) => {
    settled = await settleChanges(run, user, changes);
    if (sent) await addMine(run, user, sent);
    return settled.dropped.map((id) => ({ kind: "bank" as const, id }));
  });
  await forgetShared(settled.codes);
  return { ...synced, takenDown: settled.dropped, sharing: await readSharing(user) };
}
/** scripts/public-banks.mjs remove 對資料庫做的事 */
export async function takeDownByAdmin(code: string) {
  const { rows } = await pg.query<{ joined_id: string; content: Uint8Array }>("select joined_id, content from bank_shares where code = $1", [code]);
  const both = [rows[0].joined_id, rows[0].content];
  await pg.query("insert into removed_banks (joined_id, content) values ($1, $2)", both);
  await pg.query("delete from public_banks p using bank_shares s where p.user_id = s.user_id and p.bank_id = s.bank_id and (s.joined_id = $1 or s.content = $2)", both);
  await pg.query("update bank_shares set open = false, reason = 'removed' where joined_id = $1 or content = $2", both);
  resetCache();
}
