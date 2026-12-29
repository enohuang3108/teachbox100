import "server-only";
import { digest } from "@/lib/crypt";
import { db, transaction, type Query } from "@/lib/db";
import { claimFlush, closedHours, dropHour, playsOf } from "@/lib/short-link";
import type { DevicePlays } from "./items";

const mark = (userId: string) => digest(`player:${userId}`).toString("hex").slice(0, 32);
export const playerPass = (userId: string) => `${userId}.${mark(userId)}`;
/** 通行證是我們發的才認；登入狀態要查資料庫，每開一局都查會讓它一直醒著 */
export function playerFrom(pass: unknown) {
  if (typeof pass !== "string") return null;
  const userId = pass.slice(0, pass.lastIndexOf("."));
  return userId && pass === playerPass(userId) ? userId : null;
}

/**
 * 把 Redis 裡累積的局數整批寫回資料庫，一小時最多一次。
 * 一個小時一桶，只寫已經結束的；寫過的桶跟局數在同一個交易裡記下來，
 * 兩個請求同時寫回、或寫完還沒清掉就斷線，都只算一次。
 */
export async function flushPlays() {
  if (!(await claimFlush())) return;
  for (const hour of await closedHours()) {
    const plays = Object.entries(await playsOf(hour));
    await transaction(async (query) => {
      const { rows } = await query("insert into play_batches (hour) values ($1) on conflict do nothing returning hour", [hour]);
      if (!rows.length || !plays.length) return;
      const added = [plays.map(([id]) => id), plays.map(([, n]) => Number(n))];
      // 刪掉的題庫對不到，就不算了
      await query("update bank_shares s set plays = s.plays + t.n from unnest($1::text[], $2::int[]) as t (id, n) where s.joined_id = t.id", added);
      await query("update public_banks p set plays = s.plays from bank_shares s where s.joined_id = any($1) and p.user_id = s.user_id and p.bank_id = s.bank_id", [added[0]]);
    });
    await dropHour(hour);
  }
}

/** 一份題庫記到幾台裝置；學校白板每次登入登出都算一台，更舊的併成一列 */
const MAX_DEVICES = 20;

/** 這台裝置的累計數。沒變大就不寫；不在帳號裡的題庫不收 */
export async function addMine(query: Query, userId: string, { device, counts }: DevicePlays) {
  const { rows } = await query<{ bank_id: string }>(
    `insert into my_plays (user_id, bank_id, device, n)
     select $1, l.id, $2, t.n from unnest($3::text[], $4::int[]) as t (id, n) join library l on l.user_id = $1 and l.kind = 'bank' and l.id = t.id and l.payload is not null
     on conflict (user_id, bank_id, device) do update set n = excluded.n where my_plays.n < excluded.n returning bank_id`,
    [userId, device, Object.keys(counts), Object.values(counts)],
  );
  if (!rows.length) return;
  const many = await query<{ bank_id: string }>("select bank_id from my_plays where user_id = $1 group by bank_id having count(*) > $2", [userId, MAX_DEVICES]);
  for (const { bank_id } of many.rows) {
    const sum = await query<{ n: number }>("delete from my_plays where user_id = $1 and bank_id = $2 and device <> $3 returning n", [userId, bank_id, device]);
    await query("insert into my_plays (user_id, bank_id, device, n) values ($1, $2, 'earlier', $3)", [userId, bank_id, sum.rows.reduce((all, row) => all + row.n, 0)]);
  }
}
export async function forgetMine(query: Query, userId: string, ids: string[]) {
  if (ids.length) await query("delete from my_plays where user_id = $1 and bank_id = any($2)", [userId, ids]);
}
export async function myPlays(userId: string) {
  const { rows } = await db().query<{ bank_id: string; n: number }>("select bank_id, sum(n)::int as n from my_plays where user_id = $1 group by bank_id", [userId]);
  return Object.fromEntries(rows.map((row) => [row.bank_id, row.n]));
}
