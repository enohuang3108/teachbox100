import "server-only";
import { digest, unseal } from "@/lib/crypt";
import type { Query } from "@/lib/db";
import { sharedQuestions, type SavedBank } from "@/lib/questions/library";
import { DIFFICULTIES, difficultyOf } from "@/lib/questions/types";
import { randomInt } from "node:crypto";
import { CODE_CHARS, JOINED, MIN_SHARED, type HoldReason } from "./bank-code";
import { joinedId } from "./joined-id";
import { printable, squeeze } from "./text";
import { NO_GRADE, titleTerms, UNSORTED } from "./public";


const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
/** 跟 syncLibrary 同一把鎖：同一個人的兩台裝置、同步與按開關都排隊 */
export const lockUser = (query: Query, userId: string) => query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [userId]);

const cut = (raw: string, max: number) => {
  const text = Array.from(printable(raw));
  return text.length > max ? `${text.slice(0, max).join("")}…` : text.join("");
};
/** 老師選了什麼；沒選過是 null，就是只有自己。share 是公開 */
type Choice = "share" | "link" | "private" | null;
/** 沒有被擋下的話，這一份打不打開；不打開的話是為什麼 */
function holdReason(bank: SavedBank, { choice, reason }: Row): HoldReason | null {
  // 舊版因為學生姓名擋下的：老師沒看過現在的提醒，要他重新選才算
  if (reason === "names") return "private";
  if (choice !== "share" && choice !== "link") return "private";
  return choice === "share" && sharedQuestions(bank).length < MIN_SHARED ? "small" : null;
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

type Row = { id: string; code: string | null; choice: Choice; open: boolean | null; reason: string | null; marked: boolean };

/** 還沒有代碼的一次產生：第一次登入可能一次進來 50 份 */
async function giveCodes(query: Query, userId: string, rows: Row[]) {
  for (let tries = 0; ; tries++) {
    const without = rows.filter((row) => !row.code);
    if (!without.length) return;
    if (tries === 5) throw new Error("bank code collision");
    const codes = without.map(newCode);
    const made = await query<{ bank_id: string; code: string }>(
      `insert into bank_shares (code, joined_id, user_id, bank_id) select code, joined_id, $1, bank_id from unnest($2::text[], $3::text[], $4::text[]) as t (code, joined_id, bank_id)
       on conflict (code) do nothing returning bank_id, code`,
      [userId, codes, codes.map(joinedId), without.map((row) => row.id)],
    );
    for (const { bank_id, code } of made.rows) without.find((row) => row.id === bank_id)!.code = code;
  }
}

/** codes 是要失效的代碼；listed 是公開題庫的清單有沒有變 */
export type Settled = { codes: string[]; listed: boolean };

/**
 * 算出每份題庫打不打開，把公開題庫那一份寫成一樣。要跟改動在同一個交易裡：
 * 分開做的話，剛改成只有自己、或剛被擋下的那一版會先被別人讀到。
 * ids 是動過的題庫，null 是全部（作者名稱變了）。
 */
export async function settle(query: Query, userId: string, ids: string[] | null): Promise<Settled> {
  const { rows } = await query<Row>(
    `select l.id, s.code, s.choice, s.open, s.reason, exists (select 1 from flagged_versions f where f.joined_id = s.joined_id) as marked
     from library l left join bank_shares s on s.user_id = l.user_id and s.bank_id = l.id
     where l.user_id = $1 and l.kind = 'bank' and l.payload is not null and l.id not like $2`,
    [userId, `${JOINED}%`],
  );
  const blocked = (row: Row) => row.reason === "removed" || row.reason === "hidden";
  // 還沒有代碼的也要：帳號裡原本就有的題庫。被擋下的每次都看，管理者處理了才知道
  const todo = rows.filter((row) => !ids || !row.code || blocked(row) || ids.includes(row.id));
  const live = new Set(rows.map((row) => row.id));
  // 全部重算時也要找：以前漏掉的會一直公開列著
  const gone = ids
    ? ids.filter((id) => !live.has(id))
    : (await query<{ bank_id: string }>("select bank_id from public_banks where user_id = $1 union select bank_id from bank_shares where user_id = $1 and open", [userId])).rows.map((row) => row.bank_id).filter((id) => !live.has(id));
  const out: Settled = { codes: [], listed: false };
  if (gone.length) {
    await query("delete from public_banks where user_id = $1 and bank_id = any($2)", [userId, gone]);
    // 刪掉的題庫局數也不留；代碼留著，復原才拿得回同一個。給別人看的舊版也留著：馬上復原時，沒公開的新版才不會跟著放出去
    const left = await query<{ code: string; open: boolean; choice: Choice }>("update bank_shares set plays = 0 where user_id = $1 and bank_id = any($2) returning code, open, choice", [userId, gone]);
    out.codes.push(...left.rows.filter((row) => row.open).map((row) => row.code));
    out.listed = left.rows.some((row) => row.open && row.choice !== "link");
  }
  if (!todo.length) return out;

  await giveCodes(query, userId, todo);
  const saved = await query<{ id: string; payload: Uint8Array; published: Uint8Array | null }>(
    "select l.id, l.payload, s.published from library l join bank_shares s on s.user_id = l.user_id and s.bank_id = l.id where l.user_id = $1 and l.kind = 'bank' and l.id = any($2)",
    [userId, todo.map((row) => row.id)],
  );
  const contents = new Map(saved.rows.map((row) => [row.id, row]));
  const author = (await query<{ name: string }>("select name from authors where user_id = $1", [userId])).rows[0]?.name ?? "";
  const unpack = (row: Row, payload: Uint8Array) => JSON.parse(unseal(Buffer.from(payload), `library:${userId}:bank:${row.id}`)) as SavedBank;
  const caught: string[] = [];
  const read = todo.map((row) => {
    // 下面算的都是別人看得到的那一版：作者改了先不給別人看的，用留下來的
    const { payload, published } = contents.get(row.id)!;
    let bank = unpack(row, payload);
    if (published && bank.behind && (row.choice === "share" || row.choice === "link")) bank = unpack(row, published);
    else if (published) caught.push(row.id);
    return { row, bank, content: contentMark(bank), seen: seenMark(bank, author), held: holdReason(bank, row) };
  });

  // 作者按了更新、或收回了：跟作者的一樣，不用多存一份
  if (caught.length) await query("update bank_shares set published = null, published_rev = null where user_id = $1 and bank_id = any($2)", [userId, caught]);

  // 只有自己、也沒被標記過的（大部分）一次寫完；別人看不到，不用清快取
  const quiet = read.filter(({ row, held }) => held === "private" && !row.open && !blocked(row) && !row.marked);
  if (quiet.length)
    await query(
      `update bank_shares s set choice = case when s.reason = 'names' then null else s.choice end, reason = 'private', content = t.content, seen = t.seen from unnest($2::text[], $3::bytea[], $4::bytea[]) as t (id, content, seen)
       where s.user_id = $1 and s.bank_id = t.id`,
      [userId, quiet.map(({ row }) => row.id), quiet.map(({ content }) => content), quiet.map(({ seen }) => seen)],
    );

  for (const { row, bank, content, seen, held } of read.filter((one) => !quiet.includes(one))) {
    const [code, listed] = [row.code!, row.choice !== "link"];
    out.codes.push(code);
    // 先鎖這一列再看有沒有被擋：同時有人檢舉，才不會用剛才的結果把隱藏蓋回去
    await query("select 1 from bank_shares where user_id = $1 and bank_id = $2 for update", [userId, row.id]);
    // 收回之後畫面顯示的是關著：選過的公開不算數了，補到題數時不會悄悄又公開。舊版因為姓名擋下的也是
    const reset = held === "small" || row.reason === "names";
    // 被檢舉後改乾淨、管理者放行了那一版，再改回被檢舉的這一版：他沒看過這一版，先停下來
    if (held === null)
      await query(
        `insert into flagged_versions (joined_id, seen, content, real_content) select $1, $2, $2, $3
         where exists (select 1 from bank_reports where user_id = $4 and bank_id = $5 and seen = $2 and handled) and not exists (select 1 from reviewed_versions where seen = $2)
         on conflict do nothing`,
        [joinedId(code), seen, content, userId, row.id],
      );
    const state = (await query<{ state: "hidden" | "removed" | null }>("select bank_verdict($1, $2, $3) as state", [joinedId(code), seen, content])).rows[0].state;
    // 系統自動標記的，content 填版本雜湊（真的放 real_content）：對不到任何人的題目，抄別人的再弄到自己被停用也連累不到對方。管理者下指令的才連帶（review.mjs）
    // 被擋的這一版也標記起來：隱藏中的題庫怎麼改都要管理者看過現在這一版。從來沒要打開、只是題目剛好一樣的不算
    const flagged = await query(
      `insert into flagged_versions (joined_id, seen, content, real_content) select $1, $2, $2, $3
       where $4::boolean and ($5::boolean or exists (select 1 from flagged_versions f left join reviewed_versions r on r.seen = f.seen where f.joined_id = $1 and r.state is distinct from 'approved'))
       on conflict (joined_id, seen) do update set content = flagged_versions.content returning 1`,
      [joinedId(code), seen, content, state !== null, held === null],
    );
    const reason = flagged.rows.length ? state : held;
    out.listed ||= listed && (!!row.open || reason === null);
    await query("update bank_shares set open = $3, reason = $4, content = $5, seen = $6, choice = case when $7 then null else choice end where user_id = $1 and bank_id = $2", [userId, row.id, reason === null, reason, content, seen, reset]);
    // 只差管理者審核的留著那一列：他才看得到內容，放行也能馬上恢復
    if (held !== null || !listed) {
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
  return out;
}
