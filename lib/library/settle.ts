import "server-only";
import { digest, unseal } from "@/lib/crypt";
import type { Query } from "@/lib/db";
import { fingerprint, sharedQuestions, type SavedBank } from "@/lib/questions/library";
import { DIFFICULTIES, difficultyOf } from "@/lib/questions/types";
import type { Roster } from "@/lib/rosters/library";
import { randomInt } from "node:crypto";
import { CODE_CHARS, JOINED, MIN_SHARED, type HoldReason } from "./bank-code";
import { joinedId } from "./joined-id";
import { namesIn } from "./names";
import { printable, squeeze } from "./text";
import { NO_GRADE, titleTerms, UNSORTED } from "./public";


const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
/** 跟 syncLibrary 同一把鎖：同一個人的兩台裝置、同步與按開關都排隊 */
export const lockUser = (query: Query, userId: string) => query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [userId]);
export const nameMark = (userId: string, name: string) => digest(`name:${userId}:${name}`).toString("base64").slice(0, 16);

const cut = (raw: string, max: number) => {
  const text = Array.from(printable(raw));
  return text.length > max ? `${text.slice(0, max).join("")}…` : text.join("");
};
/** 沒有被擋下的話，這一份要不要共享；不要的話是為什麼 */
function holdReason(bank: SavedBank, unknownNames: string[], choice: string | null, byDefault: boolean | null): HoldReason | null {
  if (choice === "private") return "private";
  if (unknownNames.length) return "names"; // 按過共享也一樣：那時候還沒有這個名字
  // 太少的一律不共享
  const few = sharedQuestions(bank).length < MIN_SHARED;
  if (choice === "share") return few ? "small" : null;
  if (byDefault === null) return "unasked";
  if (!byDefault) return "private";
  if (bank.copied !== undefined && bank.copied === fingerprint(bank.questions)) return "copied";
  return few ? "small" : null;
}

/** 題目內容的雜湊：順序、空白、標點、大小寫、選項排列、難度、解析不同都算同一份 */
export function contentMark(bank: Pick<SavedBank, "questions" | "off">) {
  const lines = sharedQuestions(bank).map((q) => [q.type, squeeze(q.text), ...(q.options ?? []).map(squeeze).sort(), squeeze(q.answer)].join("|"));
  return digest(`content:${lines.sort().join("\n")}`);
}
/** 這一版的雜湊：別人看得到的全部。改任何一項，之前的放行就不算 */
const seenMark = (bank: SavedBank, author: string) =>
  digest(`seen:${JSON.stringify([bank.title, author, bank.grade ?? null, bank.subject ?? null, sharedQuestions(bank).map((q) => [q.type, q.text, q.options ?? [], q.answer, q.explanation ?? "", difficultyOf(q)])])}`);

/** 讀的時候再判斷一次（s 是 bank_shares）：open 是先算好的，剛好同時擋下的那一瞬間可能還沒更新到 */
export const NOT_BLOCKED = "bank_verdict(s.joined_id, s.seen, s.content) is null";

/** 管理者下架的，這位老師加入過的那份改成刪除紀錄：每台裝置都會拿掉，也不會被別台又帶回來。回傳題庫 id */
export async function dropRemoved(query: Query, userId: string) {
  const { rows } = await query<{ id: string }>(
    `update library set payload = null, updated_at = greatest(updated_at + 1, $2), rev = nextval('library_rev')
     where user_id = $1 and kind = 'bank' and payload is not null and id like $3 and bank_taken_down(id) returning id`,
    [userId, Date.now(), `${JOINED}%`],
  );
  return rows.map((row) => row.id);
}

type Row = { id: string; code: string | null; choice: string | null; allowed: string[] | null; reason: string | null };

/**
 * 算出每份題庫要不要共享，把共享題庫那一份寫成一樣。要跟改動在同一個交易裡：
 * 分開做的話，剛出現學生姓名的那一版會先被別人讀到。
 * ids 是動過的題庫，null 是全部（名單或預設變了）。回傳要失效的代碼。
 */
export async function settle(query: Query, userId: string, ids: string[] | null): Promise<string[]> {
  const { rows } = await query<Row>(
    `select l.id, s.code, s.choice, s.allowed, s.reason from library l left join bank_shares s on s.user_id = l.user_id and s.bank_id = l.id
     where l.user_id = $1 and l.kind = 'bank' and l.payload is not null and l.id not like $2`,
    [userId, `${JOINED}%`],
  );
  // 還沒有代碼的也要：帳號裡原本就有的題庫。被擋下的每次都看，管理者處理了才知道
  const todo = rows.filter((row) => !ids || !row.code || row.reason === "removed" || row.reason === "hidden" || ids.includes(row.id));
  const live = new Set(rows.map((row) => row.id));
  // 全部重算時（改了名單）也要找：同一次同步裡刪掉的題庫不會列在 ids，漏了就一直公開列著
  const gone = ids
    ? ids.filter((id) => !live.has(id))
    : (await query<{ bank_id: string }>("select bank_id from public_banks where user_id = $1 union select bank_id from bank_shares where user_id = $1 and open", [userId])).rows.map((row) => row.bank_id).filter((id) => !live.has(id));
  const codes: string[] = [];
  if (gone.length) {
    await query("delete from public_banks where user_id = $1 and bank_id = any($2)", [userId, gone]);
    // 刪掉的題庫局數也不留；代碼留著，復原才拿得回同一個
    codes.push(...(await query<{ code: string }>("update bank_shares set plays = 0 where user_id = $1 and bank_id = any($2) returning code", [userId, gone])).rows.map((row) => row.code));
  }
  if (!todo.length) return codes;

  const open = <T>(kind: string, id: string, payload: Uint8Array) => JSON.parse(unseal(Buffer.from(payload), `library:${userId}:${kind}:${id}`)) as T;
  const rosters = await query<{ id: string; payload: Uint8Array }>("select id, payload from library where user_id = $1 and kind = 'roster' and payload is not null", [userId]);
  const names = rosters.rows.flatMap(({ id, payload }) => open<Roster>("roster", id, payload).names);
  const profile = (await query<{ name: string; by_default: boolean | null }>("select name, by_default from authors where user_id = $1", [userId])).rows[0];
  const byDefault = profile?.by_default ?? null;

  for (const row of todo) {
    for (let tries = 0; !row.code; tries++) {
      if (tries === 5) throw new Error("bank code collision");
      const code = newCode();
      const made = await query<{ code: string }>("insert into bank_shares (code, joined_id, user_id, bank_id) values ($1, $2, $3, $4) on conflict (code) do nothing returning code", [code, joinedId(code), userId, row.id]);
      row.code = made.rows[0]?.code ?? null;
    }
    codes.push(row.code);
    const saved = await query<{ payload: Uint8Array }>("select payload from library where user_id = $1 and kind = 'bank' and id = $2", [userId, row.id]);
    const bank = open<SavedBank>("bank", row.id, saved.rows[0].payload);
    const unknown = namesIn(bank, names).filter((name) => !row.allowed?.includes(nameMark(userId, name)));
    // 先鎖這一列再看有沒有被擋：同時有人檢舉滿了，才不會用剛才的結果把隱藏蓋回共享中
    await query("select 1 from bank_shares where user_id = $1 and bank_id = $2 for update", [userId, row.id]);
    const [content, seen] = [contentMark(bank), seenMark(bank, profile?.name ?? "")];
    // 收回之後畫面顯示的是關著：按過的共享不算數了，補到題數時照預設，不會悄悄又公開
    const reset = row.choice === "share" && sharedQuestions(bank).length < MIN_SHARED;
    const held = holdReason(bank, unknown, row.choice ?? (bank.private ? "private" : null), byDefault);
    // 被檢舉後改乾淨、管理者放行了那一版，再改回被檢舉的這一版：他沒看過這一版，先停下來
    if (held === null)
      await query(
        `insert into flagged_versions (joined_id, seen, content, real_content) select $1, $2, $2, $3
         where exists (select 1 from bank_reports where user_id = $4 and bank_id = $5 and seen = $2 and handled) and not exists (select 1 from reviewed_versions where seen = $2)
         on conflict do nothing`,
        [joinedId(row.code), seen, content, userId, row.id],
      );
    const state = (await query<{ state: "hidden" | "removed" | null }>("select bank_verdict($1, $2, $3) as state", [joinedId(row.code), seen, content])).rows[0].state;
    // 系統自動標記的，content 填版本雜湊（真的放 real_content）：對不到任何人的題目，抄別人的再弄到自己被停用也連累不到對方。管理者下指令的才連帶（review.mjs）
    // 被擋的這一版也標記起來：隱藏中的題庫怎麼改都要管理者看過現在這一版。從來沒要公開、只是題目剛好一樣的不算
    const flagged = await query(
      `insert into flagged_versions (joined_id, seen, content, real_content) select $1, $2, $2, $3
       where $4::boolean and ($5::boolean or exists (select 1 from flagged_versions f left join reviewed_versions r on r.seen = f.seen where f.joined_id = $1 and r.state is distinct from 'approved'))
       on conflict (joined_id, seen) do update set content = flagged_versions.content returning 1`,
      [joinedId(row.code), seen, content, state !== null, held === null],
    );
    const reason = flagged.rows.length ? state : held;
    await query("update bank_shares set open = $3, reason = $4, content = $5, seen = $6, choice = case when $7 then null else choice end where user_id = $1 and bank_id = $2", [userId, row.id, reason === null, reason, content, seen, reset]);
    // 只差管理者審核的留著那一列：他才看得到內容，放行也能馬上恢復
    if (held !== null) {
      await query("delete from public_banks where user_id = $1 and bank_id = $2", [userId, row.id]);
      continue;
    }
    const questions = sharedQuestions(bank);
    const title = cut(bank.title, 60);
    await query(
      `insert into public_banks (user_id, bank_id, title, grade, subject, easy, normal, hard, terms, plays)
       select $1, $2, $3, $4::smallint, $5, $6::int, $7::int, $8::int, $9::text[], plays from bank_shares where user_id = $1 and bank_id = $2
       on conflict (user_id, bank_id) do update set title = excluded.title, grade = excluded.grade, subject = excluded.subject,
         easy = excluded.easy, normal = excluded.normal, hard = excluded.hard, terms = excluded.terms`,
      [userId, row.id, title, bank.grade ?? NO_GRADE, bank.subject ?? UNSORTED, ...DIFFICULTIES.map((d) => questions.filter((q) => difficultyOf(q) === d).length), titleTerms(title)],
    );
  }
  return codes;
}
