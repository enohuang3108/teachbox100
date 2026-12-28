import "server-only";
import { transaction, db } from "@/lib/db";
import type { Question } from "@/lib/questions/types";
import { NO_NAME } from "./bank-code";
import { cached, changed } from "./cached";
import { joinedId } from "./joined-id";
import { flushPlays } from "./plays";
import { NOT_BLOCKED } from "./settle";
import { queryTerms, type PublicPage, type PublicSearch, type Reason } from "./public";

const PAGE = 20;
/** 有人共享、收回、被隱藏時馬上失效；管理者的指令碰不到快取，最慢等這麼久 */
const HALF_HOUR = 30 * 60;
/** 幾個不同的人檢舉就先隱藏 */
export const HIDE_AT = 3;

const TAG = "public-banks";
export const forgetPublic = () => changed([TAG]);

type Row = { code: string; title: string; name: string | null; grade: number; subject: string; easy: number; normal: number; hard: number; plays: number; sample: Question[]; seq: string | number };

export async function searchPublic({ query, grade, subject, after, sort }: PublicSearch): Promise<PublicPage> {
  const terms = queryTerms(query).sort();
  // 打了字卻沒有一個能找的（只有標點）：什麼都不符合，不是全部列出來
  if (query.trim() && !terms.length) return { banks: [], next: null };
  return cached({ key: [TAG, JSON.stringify([terms, grade, subject, after, sort])], mark: TAG, maxAge: HALF_HOUR }, async () => {
    // 反正要連資料庫了，順便把累積的局數寫回來
    await flushPlays().catch((error) => console.error("[plays] flush failed", error));
    const byPlays = sort === "plays";
    const { rows } = await db().query<Row>(
      `select s.code, p.title, p.grade, p.subject, p.easy, p.normal, p.hard, p.plays, p.sample, p.seq, a.name from public_banks p
       join bank_shares s on s.user_id = p.user_id and s.bank_id = p.bank_id and s.open and ${NOT_BLOCKED}
       left join authors a on a.user_id = p.user_id
       where ($1::text[] = '{}' or p.terms @> $1) and ($2::int is null or p.grade = $2) and ($3::text is null or p.subject = $3) and ($4::bigint is null or ${byPlays ? "(p.plays, p.seq) < ($5::int, $4)" : "p.seq < $4 and $5::int is not null"})
       order by ${byPlays ? "p.plays desc, " : ""}p.seq desc limit $6`,
      [terms, grade, subject, after?.[1] ?? null, after?.[0] ?? null, PAGE + 1],
    );
    const page = rows.slice(0, PAGE);
    return {
      banks: page.map((row) => ({ id: joinedId(row.code), code: row.code, title: row.title, author: row.name || NO_NAME, grade: row.grade, subject: row.subject, counts: { easy: row.easy, normal: row.normal, hard: row.hard }, plays: row.plays, sample: row.sample })),
      next: rows.length > PAGE ? [page.at(-1)!.plays, Number(page.at(-1)!.seq)] : null,
    };
  });
}

/**
 * 檢舉共享題庫裡的一份。同一人同一版只記一次；滿 3 個不同的人就先隱藏，題目相同的別份一起等管理者看。
 * 管理者放行過的版本照樣記下來給他看，但不會自動隱藏。
 */
export async function report(reporterId: string, code: string, reason: Reason): Promise<"ok" | "missing" | "own"> {
  const { result, hidden } = await transaction<{ result: "ok" | "missing" | "own"; hidden: string[] }>(async (query) => {
    const { rows } = await query<{ user_id: string; bank_id: string; joined_id: string; seen: Uint8Array; content: Uint8Array; approved: boolean }>(
      `select s.user_id, s.bank_id, s.joined_id, s.seen, s.content, exists (select 1 from approved_banks a where a.seen = s.seen) as approved
       from bank_shares s where s.code = $1 and s.open for update of s`,
      [code],
    );
    if (!rows[0]) return { result: "missing", hidden: [] };
    const { user_id, bank_id, joined_id, seen, content, approved } = rows[0];
    if (user_id === reporterId) return { result: "own", hidden: [] };
    await query(
      `insert into bank_reports (user_id, bank_id, reporter_id, reason, seen, content) values ($1, $2, $3, $4, $5, $6)
       on conflict (user_id, bank_id, reporter_id, seen) do update set reason = excluded.reason, created_at = now(), handled = false where bank_reports.handled`,
      [user_id, bank_id, reporterId, reason, seen, content],
    );
    if (approved) return { result: "ok", hidden: [] };
    const waiting = "from bank_reports r where r.user_id = $1 and r.bank_id = $2 and not r.handled and not exists (select 1 from approved_banks a where a.seen = r.seen)";
    const open = await query<{ n: number }>(`select count(distinct reporter_id)::int as n ${waiting}`, [user_id, bank_id]);
    if (open.rows[0].n < HIDE_AT) return { result: "ok", hidden: [] };
    // 作者中途改過的話，被檢舉的每一版都要管理者看
    await query(`insert into blocked_banks (joined_id, seen, content, state) select distinct $3, r.seen, r.content, 'hidden' ${waiting} on conflict do nothing`, [user_id, bank_id, joined_id]);
    const held = await query<{ joined_id: string }>(
      `update bank_shares s set open = false, reason = 'hidden'
       where s.open and (s.joined_id = $1 or s.content in (select content from blocked_banks where joined_id = $1)) and bank_verdict(s.joined_id, s.seen, s.content) = 'hidden' returning s.joined_id`,
      [joined_id],
    );
    return { result: "ok", hidden: held.rows.map((row) => row.joined_id) };
  });
  // 等管理者看過之前，代碼也先停
  if (hidden.length) await changed([...hidden, TAG]);
  return result;
}
