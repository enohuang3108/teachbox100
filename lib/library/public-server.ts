import "server-only";
import { transaction, db } from "@/lib/db";
import { NO_NAME } from "./bank-code";
import { cached, changed } from "./cached";
import { joinedId } from "./joined-id";
import { flushPlays } from "./plays";
import { NOT_BLOCKED } from "./settle";
import { tellAdmin } from "./tell-admin";
import { SUBJECTS, wantedFrom, type PublicPage, type PublicSearch, type Reason } from "./public";

const PAGE = 20;
/** 官方題庫一共就幾十份，照年級排時不分頁，才能一眼往下找 */
const ALL = 200;
/** 有人共享、收回、被隱藏時馬上失效；管理者的指令碰不到快取，最慢等這麼久 */
const HALF_HOUR = 30 * 60;

/** 官方題庫都在這個帳號底下，沒有人能登入它（lib/library/official.ts）；登入產生的 id 是 32 碼亂數，不會撞到 */
export const OFFICIAL_USER = "teachbox100";

/** 包成 case：直接寫 is null，Postgres 會以為幾乎每一份都被擋下，改成整張表掃一遍。5,000 份時差 200 倍 */
const LISTED = `case when ${NOT_BLOCKED} then true else false end`;

const TAG = "public-banks";
export const forgetPublic = () => changed([TAG]);

type Row = { code: string; title: string; name: string | null; grade: number; subject: string; easy: number; normal: number; hard: number; plays: number; seq: string | number };

export async function searchPublic({ query, grade, subject, official, after, sort }: PublicSearch): Promise<PublicPage> {
  const wanted = wantedFrom(query);
  // 一般的字用索引找；講到年級或科目的，名稱裡有或分類就是它都算
  const isPlace = (w: (typeof wanted)[number]) => w.grade !== undefined || w.subject !== undefined;
  const terms = [...new Set(wanted.filter((w) => !isPlace(w)).flatMap((w) => w.terms))].sort();
  const places = wanted.filter(isPlace);
  // 打了字卻沒有一個能找的（只有標點）：什麼都不符合，不是全部列出來
  if (query.trim() && !wanted.length) return { banks: [], next: null };
  return cached({ key: [TAG, JSON.stringify([terms, places, grade, subject, official, after, sort])], mark: TAG, maxAge: HALF_HOUR }, async () => {
    // 反正要連資料庫了，順便把累積的局數寫回來
    await flushPlays().catch((error) => console.error("[plays] flush failed", error));
    const byPlays = sort === "plays";
    const byGrade = sort === "grade";
    const size = byGrade ? ALL : PAGE;
    const { rows } = await db().query<Row>(
      `select s.code, p.title, p.grade, p.subject, p.easy, p.normal, p.hard, p.plays, p.seq, a.name from public_banks p
       join bank_shares s on s.user_id = p.user_id and s.bank_id = p.bank_id and s.open and ${LISTED}
       left join authors a on a.user_id = p.user_id
       where ($1::text[] = '{}' or p.terms @> $1) and not exists (select 1 from jsonb_array_elements($8::jsonb) w where
           (p.terms @> array(select jsonb_array_elements_text(w->'terms')) or p.grade = (w->>'grade')::int or p.subject = w->>'subject') is not true) and ($2::int is null or p.grade = $2) and ($3::text is null or p.subject = $3) and ($4::bigint is null or ${byPlays ? "(p.plays, p.seq) < ($5::int, $4)" : "p.seq < $4 and $5::int is not null"}) and ($7::text is null or p.user_id = $7)
       order by ${byPlays ? "p.plays desc, " : byGrade ? "p.grade, array_position($9::text[], p.subject), p.title, " : ""}p.seq desc limit $6`,
      [terms, grade, subject, after?.[1] ?? null, after?.[0] ?? null, size + 1, official ? OFFICIAL_USER : null, JSON.stringify(places), ...(byGrade ? [SUBJECTS] : [])],
    );
    const page = rows.slice(0, size);
    return {
      banks: page.map((row) => ({ id: joinedId(row.code), code: row.code, title: row.title, author: row.name || NO_NAME, grade: row.grade, subject: row.subject, counts: { easy: row.easy, normal: row.normal, hard: row.hard }, plays: row.plays })),
      next: rows.length > size ? [page.at(-1)!.plays, Number(page.at(-1)!.seq)] : null,
    };
  });
}

/** 檢舉公開題庫裡的一份（只給連結的沒有列出來，不能檢舉，管理者也看不到內容）：記下來並告訴管理者，不會自動停用。同一人同一版只記一次，管理者處理過才能再檢舉 */
export async function report(reporterId: string, code: string, reason: Reason, note: string): Promise<"ok" | "missing" | "own"> {
  const { result, news } = await transaction<{ result: "ok" | "missing" | "own"; news?: Parameters<typeof tellAdmin>[0] }>(async (query) => {
    const { rows } = await query<{ user_id: string; bank_id: string; seen: Uint8Array; content: Uint8Array; hash: string; title: string }>(
      `select s.user_id, s.bank_id, s.seen, s.content, encode(s.seen, 'hex') as hash, p.title
       from bank_shares s join public_banks p on p.user_id = s.user_id and p.bank_id = s.bank_id where s.code = $1 and s.open for update of s`,
      [code],
    );
    if (!rows[0]) return { result: "missing" };
    const { user_id, bank_id, seen, content, hash, title } = rows[0];
    if (user_id === reporterId) return { result: "own" };
    const added = await query(
      `insert into bank_reports (user_id, bank_id, reporter_id, reason, note, seen, content) values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (user_id, bank_id, reporter_id, seen) do update set reason = excluded.reason, note = excluded.note, created_at = now(), handled = false where bank_reports.handled
       returning 1`,
      [user_id, bank_id, reporterId, reason, note, seen, content],
    );
    if (!added.rows.length) return { result: "ok" };
    const { rows: people } = await query<{ n: number }>("select count(distinct reporter_id)::int as n from bank_reports where user_id = $1 and bank_id = $2 and not handled", [user_id, bank_id]);
    return { result: "ok", news: { title, hash, reason, note, people: people[0].n } };
  });
  if (news) await tellAdmin(news);
  return result;
}
