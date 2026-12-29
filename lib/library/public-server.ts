import "server-only";
import { transaction, db } from "@/lib/db";
import { NO_NAME } from "./bank-code";
import { cached, changed } from "./cached";
import { joinedId } from "./joined-id";
import { flushPlays } from "./plays";
import { hold } from "./review.mjs";
import { NOT_BLOCKED } from "./settle";
import { queryTerms, SUBJECTS, type PublicPage, type PublicSearch, type Reason } from "./public";

const PAGE = 20;
/** 官方題庫一共就幾十份，照年級排時不分頁，才能一眼往下找 */
const ALL = 200;
/** 有人共享、收回、被隱藏時馬上失效；管理者的指令碰不到快取，最慢等這麼久 */
const HALF_HOUR = 30 * 60;
/** 幾個不同的人檢舉就先隱藏 */
export const HIDE_AT = 3;

/** 官方題庫都在這個帳號底下，沒有人能登入它（lib/library/official.ts）；登入產生的 id 是 32 碼亂數，不會撞到 */
export const OFFICIAL_USER = "teachbox100";

const TAG = "public-banks";
export const forgetPublic = () => changed([TAG]);

type Row = { code: string; title: string; name: string | null; grade: number; subject: string; easy: number; normal: number; hard: number; plays: number; seq: string | number };

export async function searchPublic({ query, grade, subject, official, after, sort }: PublicSearch): Promise<PublicPage> {
  const terms = queryTerms(query).sort();
  // 打了字卻沒有一個能找的（只有標點）：什麼都不符合，不是全部列出來
  if (query.trim() && !terms.length) return { banks: [], next: null };
  return cached({ key: [TAG, JSON.stringify([terms, grade, subject, official, after, sort])], mark: TAG, maxAge: HALF_HOUR }, async () => {
    // 反正要連資料庫了，順便把累積的局數寫回來
    await flushPlays().catch((error) => console.error("[plays] flush failed", error));
    const byPlays = sort === "plays";
    const byGrade = sort === "grade";
    const size = byGrade ? ALL : PAGE;
    const { rows } = await db().query<Row>(
      `select s.code, p.title, p.grade, p.subject, p.easy, p.normal, p.hard, p.plays, p.seq, a.name from public_banks p
       join bank_shares s on s.user_id = p.user_id and s.bank_id = p.bank_id and s.open and ${NOT_BLOCKED}
       left join authors a on a.user_id = p.user_id
       where ($1::text[] = '{}' or p.terms @> $1) and ($2::int is null or p.grade = $2) and ($3::text is null or p.subject = $3) and ($4::bigint is null or ${byPlays ? "(p.plays, p.seq) < ($5::int, $4)" : "p.seq < $4 and $5::int is not null"}) and ($7::text is null or p.user_id = $7)
       order by ${byPlays ? "p.plays desc, " : byGrade ? "p.grade, array_position($8::text[], p.subject), p.title, " : ""}p.seq desc limit $6`,
      [terms, grade, subject, after?.[1] ?? null, after?.[0] ?? null, size + 1, official ? OFFICIAL_USER : null, ...(byGrade ? [SUBJECTS] : [])],
    );
    const page = rows.slice(0, size);
    return {
      banks: page.map((row) => ({ id: joinedId(row.code), code: row.code, title: row.title, author: row.name || NO_NAME, grade: row.grade, subject: row.subject, counts: { easy: row.easy, normal: row.normal, hard: row.hard }, plays: row.plays })),
      next: rows.length > size ? [page.at(-1)!.plays, Number(page.at(-1)!.seq)] : null,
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
      `select s.user_id, s.bank_id, s.joined_id, s.seen, s.content, exists (select 1 from reviewed_versions v where v.seen = s.seen and v.state = 'approved') as approved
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
    const waiting = "from bank_reports r where r.user_id = $1 and r.bank_id = $2 and not r.handled and not exists (select 1 from reviewed_versions v where v.seen = r.seen)";
    const open = await query<{ n: number }>(`select count(distinct reporter_id)::int as n ${waiting}`, [user_id, bank_id]);
    if (open.rows[0].n < HIDE_AT) return { result: "ok", hidden: [] };
    // 作者中途改過的話，被檢舉的每一版都標記
    const flagged = await query<{ content: Uint8Array }>(`insert into flagged_versions (joined_id, seen, content) select distinct $3, r.seen, r.content ${waiting} on conflict do nothing returning content`, [user_id, bank_id, joined_id]);
    return { result: "ok", hidden: await hold(query, [joined_id], [content, ...flagged.rows.map((row) => row.content)]) };
  });
  // 等管理者看過之前，代碼也先停
  if (hidden.length) await changed([...hidden, TAG]);
  return result;
}
