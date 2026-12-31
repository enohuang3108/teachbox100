// 測試共用：真的 Postgres（PGlite）加上跟 /api/library 一樣的同步順序
import { PGlite } from "@electric-sql/pglite";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { vi } from "vitest";
import { hide, remove, restore } from "./review.mjs";
import { noteChanged, plays, resetCache } from "./cache-mock";
import type { Change, DevicePlays } from "./items";

export const pg = new PGlite();
export const query = vi.fn((sql: string, params?: unknown[]) => pg.query(sql, params));
export const db = () => ({ query });
export const transaction = (run: (query: unknown) => unknown) => pg.transaction((tx) => run((sql: string, params?: unknown[]) => tx.query(sql, params)) as Promise<unknown>);

export async function migrate() {
  // 0003 由別的分支加，這裡不能依賴它
  for (const name of ["0001_shares", "0002_accounts", "0003_lessons", "0004_bank_codes", "0005_public_banks", "0006_assist", "0007_report_note", "0008_lesson_links", "0009_flag_real_content", "0010_owned_links_stay", "0011_sponsors", "0012_link_only_banks", "0013_hidden_unlisted_banks", "0014_published_banks"]) await pg.exec(await readFile(`db/migrations/${name}.sql`, "utf8"));
}
export async function reset() {
  auto.publish = false;
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  resetCache();
  plays.claimed = false;
  plays.buckets.clear();
  await pg.exec(`delete from "user"; delete from flagged_versions; delete from reviewed_versions; delete from play_batches;
    insert into "user" (id, name, email, "emailVerified") select 'u' || n, '王大明', n || '@x', true from generate_series(1, 6) n;`);
}

export const T = 1_700_000_000_000;
export const q = (id: string, difficulty: "easy" | "hard" = "easy") => ({ id, type: "boolean" as const, text: `題目${id}`, answer: "是", difficulty });
/** 內容照 id 不同，才不會被當成同一份 */
export const bank = (id: string, at = T, more: object = {}): Change => ({ kind: "bank", id, updatedAt: at, data: { id, title: id, questions: [1, 2, 3, 4, 5].map((n) => q(`${id}${n}`)), off: [], updatedAt: at, ...more } });
export const roster = (names: string[], at = T): Change => ({ kind: "roster", id: "r", updatedAt: at, data: { id: "r", title: "三年二班", names, updatedAt: at } });
export const gone = (id: string, at: number): Change => ({ kind: "bank", id, updatedAt: at, data: null });

/** 打開後，存好就公開還沒選過的，等於老師存完馬上按了公開。預設跟產品一樣是只有自己，要的測試自己打開 */
export const auto = { publish: false };
export async function sync(user: string, changes: Change[] = [], { cursor = 0, sent }: { cursor?: number; sent?: DevicePlays } = {}) {
  const { syncLibrary } = await import("./server");
  const { forgetShared, readSharing, setLevel, settleChanges } = await import("./sharing");
  const { addMine } = await import("./plays");
  let settled: Awaited<ReturnType<typeof settleChanges>> = { settled: { codes: [], listed: false }, dropped: [] };
  const synced = await syncLibrary(user, { cursor, changes }, async (run) => {
    settled = await settleChanges(run, user, changes);
    if (sent) await addMine(run, user, sent);
    return settled.dropped.map((id) => ({ kind: "bank" as const, id }));
  });
  await forgetShared(settled.settled);
  if (auto.publish)
    for (const { bank_id } of (await pg.query<{ bank_id: string }>("select bank_id from bank_shares where user_id = $1 and choice is null and reason = 'private'", [user])).rows)
      if (changes.some((c) => c.id === bank_id && c.data)) await setLevel(user, bank_id, "public");
  return { ...synced, takenDown: settled.dropped, sharing: await readSharing(user) };
}
export const hashOf = async (code: string) => (await pg.query<{ hash: string }>("select encode(seen, 'hex') as hash from bank_shares where code = $1", [code])).rows[0].hash;
const ACTIONS = { hide, remove, restore };
/** 管理者對某一版下指令，跟 scripts/public-banks.mjs 用同一份規則 */
export async function review(action: keyof typeof ACTIONS, hash: string, options: { old?: boolean } = {}) {
  const done = (await pg.transaction((tx) => ACTIONS[action]((sql: string, params?: unknown[]) => tx.query(sql, params), hash, options))) as { changed: string[]; others?: string[] };
  await noteChanged(["public-banks", ...done.changed]);
  return done;
}
export const admin = async (action: keyof typeof ACTIONS, code: string) => review(action, await hashOf(code));
