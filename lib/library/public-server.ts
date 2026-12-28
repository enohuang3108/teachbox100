import "server-only";
import { transaction, db } from "@/lib/db";
import type { Question } from "@/lib/questions/types";
import { NO_NAME } from "./bank-code";
import { cached, changed } from "./cached";
import { joinedId } from "./joined-id";
import { flushPlays } from "./plays";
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
       join bank_shares s on s.user_id = p.user_id and s.bank_id = p.bank_id and s.public_state = 'ok' and s.open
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

/** 檢舉共享題庫裡的一份。同一人再檢舉一次不多算；滿 3 個不同的人就先隱藏 */
export async function report(reporterId: string, code: string, reason: Reason): Promise<"ok" | "missing" | "own"> {
  let hidden = false; // 等管理者看過之前，代碼也先停
  const result = await transaction<"ok" | "missing" | "own">(async (query) => {
    const { rows } = await query<{ user_id: string; bank_id: string }>(
      "select user_id, bank_id from bank_shares where code = $1 and open and public_state = 'ok' for update",
      [code],
    );
    if (!rows[0]) return "missing";
    const { user_id, bank_id } = rows[0];
    if (user_id === reporterId) return "own";
    await query("insert into bank_reports (user_id, bank_id, reporter_id, reason) values ($1, $2, $3, $4) on conflict do nothing", [user_id, bank_id, reporterId, reason]);
    const open = await query<{ n: number }>("select count(*)::int as n from bank_reports where user_id = $1 and bank_id = $2 and not handled", [user_id, bank_id]);
    if (open.rows[0].n >= HIDE_AT) {
      await query("update bank_shares set public_state = 'hidden' where user_id = $1 and bank_id = $2", [user_id, bank_id]);
      hidden = true;
    }
    return "ok";
  });
  if (hidden) await Promise.all([changed([joinedId(code)]), forgetPublic()]);
  return result;
}
