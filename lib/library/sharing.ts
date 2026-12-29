import "server-only";
import type { ThemeKey } from "@/components/home/theme-key";
import type { Assist } from "./assist";
import { unseal } from "@/lib/crypt";
import { db, transaction, type Query } from "@/lib/db";
import { sharedQuestions, type SavedBank } from "@/lib/questions/library";
import { changedAt } from "@/lib/short-link";
import { JOINED, NO_NAME, type FollowRequest, type FollowResponse, type SharedBank, type Sharing } from "./bank-code";
import { cached, changed } from "./cached";
import type { Change } from "./items";
import { joinedId } from "./joined-id";
import { dropLinks } from "./links";
import { flushPlays, forgetMine, myPlays, playerPass } from "./plays";
import { forgetPublic } from "./public-server";
import { dropRemoved, lockUser, nameMark, NOT_BLOCKED, settle } from "./settle";

/** 一次回應最多放多少：平台的回應上限是 4.5 MB */
const PAGE_BYTES = 2_000_000;
/** 作者改了馬上失效；沒改的也最多留一小時 */
const HOUR = 60 * 60;

/** 代碼變動過：之後讀到的一定是新的（lib/library/cached.ts） */
const forget = (codes: string[]) => changed(codes.map(joinedId));

/** 這位老師每份題庫的代碼與共享狀態 */
export async function readSharing(userId: string): Promise<Sharing> {
  await flushPlays().catch((error) => console.error("[plays] flush failed", error));
  const { rows } = await db().query<{ id: string } & Sharing["banks"][string]>(
    `select s.bank_id as id, s.code, s.open, s.reason, s.plays from bank_shares s
     join library l on l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id and l.payload is not null
     where s.user_id = $1`,
    [userId],
  );
  const author = await db().query<{ name: string; by_default: boolean | null }>("select name, by_default from authors where user_id = $1", [userId]);
  return { author: author.rows[0]?.name ?? "", byDefault: author.rows[0]?.by_default ?? null, player: playerPass(userId), mine: await myPlays(userId), banks: Object.fromEntries(rows.map(({ id, ...bank }) => [id, bank])) };
}

/** 同步的交易裡最後一步：拿掉下架的、算出每份要不要共享。codes 是 commit 之後要失效的代碼 */
export async function settleChanges(query: Query, userId: string, changes: Change[]) {
  const dropped = await dropRemoved(query, userId);
  return { dropped, codes: await settleOwn(query, userId, changes) };
}
async function settleOwn(query: Query, userId: string, changes: Change[]) {
  await forgetMine(query, userId, changes.filter((c) => c.kind === "bank" && !c.data).map((c) => c.id));
  // 存的時候說了只有自己的，蓋過之前按過的共享：新增時剛好跟共享中的同名，會存成同一份
  const hidden = changes.filter((c) => c.kind === "bank" && (c.data as SavedBank | null)?.private).map((c) => c.id);
  if (hidden.length) await query("update bank_shares set choice = 'private' where user_id = $1 and bank_id = any($2)", [userId, hidden]);
  if (changes.some((c) => c.kind === "roster")) return settle(query, userId, null);
  return settle(query, userId, changes.filter((c) => c.kind === "bank" && !c.id.startsWith(JOINED)).map((c) => c.id));
}
/** 交易 commit 之後才能叫 */
export async function forgetShared(codes: string[]) {
  if (!codes.length) return;
  await forget(codes);
  await forgetPublic();
}

/**
 * 老師自己切換一份。names 是他看過、確定可以放的姓名；伺服器找到別的名字就還是不共享。
 * 不是自己的、還沒同步的回 false。
 */
export async function setOpen(userId: string, bankId: string, open: boolean, names: string[] = []) {
  const codes = await transaction(async (query) => {
    await lockUser(query, userId);
    const { rows } = await query<{ code: string }>(
      "update bank_shares set choice = $3, allowed = case when $3 = 'share' then $4::text[] else allowed end where user_id = $1 and bank_id = $2 returning code",
      [userId, bankId, open ? "share" : "private", names.map((name) => nameMark(userId, name))],
    );
    return rows.length ? settle(query, userId, [bankId]) : null;
  });
  if (codes) await forgetShared(codes);
  return codes !== null;
}

/** 主題與預設輔助設定跟著帳號。給了哪一項就換哪一項，回傳現在的 */
export async function syncPrefs(userId: string, { theme, assist }: { theme?: ThemeKey; assist?: Assist }) {
  type Row = { theme: ThemeKey | null; assist: Assist | null };
  const { rows } = await (theme || assist
    ? db().query<Row>(
        `insert into authors (user_id, theme, assist) values ($1, $2, $3::jsonb) on conflict (user_id)
         do update set theme = coalesce(excluded.theme, authors.theme), assist = coalesce(excluded.assist, authors.assist) returning theme, assist`,
        [userId, theme ?? null, assist ? JSON.stringify(assist) : null],
      )
    : db().query<Row>("select theme, assist from authors where user_id = $1", [userId]));
  return { theme: rows[0]?.theme ?? null, assist: rows[0]?.assist ?? null };
}

/** 題庫預設要不要共享；自己切換過的那幾份不受影響 */
export async function setDefault(userId: string, byDefault: boolean) {
  const codes = await transaction(async (query) => {
    await lockUser(query, userId);
    // 沒變就不用把每一份題庫重看一次，但代碼照樣回：上次可能存好了、清快取卻失敗，老師再按一次要清得到
    const { rows } = await query<{ by_default: boolean | null }>("select by_default from authors where user_id = $1", [userId]);
    if (rows[0]?.by_default === byDefault) return (await query<{ code: string }>("select code from bank_shares where user_id = $1", [userId])).rows.map((row) => row.code);
    await query("insert into authors (user_id, by_default) values ($1, $2) on conflict (user_id) do update set by_default = excluded.by_default", [userId, byDefault]);
    return settle(query, userId, null);
  });
  await forgetShared(codes);
}

const codesOf = async (userId: string) =>
  (await db().query<{ code: string }>("select code from bank_shares where user_id = $1", [userId])).rows.map((row) => row.code);

/** 分享時顯示的名字；空字串是不留名字 */
export async function setAuthor(userId: string, name: string) {
  const codes = await transaction(async (query) => {
    await lockUser(query, userId);
    await query("insert into authors (user_id, name) values ($1, $2) on conflict (user_id) do update set name = excluded.name", [userId, name]);
    // 名字也是別人看得到的：每一份都是新版本
    return settle(query, userId, null);
  });
  await forgetShared(codes);
}

export async function deleteUser(userId: string) {
  // 刪掉之後就查不到代碼了，先記著才能讓它們失效。刪之前也記一次：
  // 刪完那一刻 Redis 剛好斷線也不能重試，靠這一次照樣失效（變動後 60 秒內開始的讀取都不留用）
  const codes = await codesOf(userId);
  await forgetShared(codes);
  await transaction((query) => dropLinks(query, userId, null));
  await db().query('delete from "user" where id = $1', [userId]);
  await forgetShared(codes).catch((error) => console.error("[sharing] forget after delete failed", error));
}

/** 快取裡放的是密文。沒有這個代碼、作者收回或刪掉、被檢舉隱藏都是 closed；removed 是管理者下架 */
const load = (code: string, options: { changed?: number; cachedOnly?: boolean } = {}) =>
  cached({ key: ["bank-code", joinedId(code)], mark: joinedId(code), maxAge: HOUR, ...options }, async () => {
    const removed = await db().query<{ gone: boolean }>("select bank_taken_down($1) as gone", [joinedId(code)]);
    if (removed.rows[0].gone) return { state: "removed" as const };
    const { rows } = await db().query<{ user_id: string; bank_id: string; payload: Uint8Array; rev: string | number; name: string | null }>(
      `select s.user_id, s.bank_id, l.payload, l.rev, a.name from bank_shares s
       join library l on l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id
       left join authors a on a.user_id = s.user_id
       where s.code = $1 and s.open and ${NOT_BLOCKED} and l.payload is not null`,
      [code],
    );
    const row = rows[0];
    if (!row) return { state: "closed" as const };
    return { state: "ok" as const, box: `library:${row.user_id}:bank:${row.bank_id}`, payload: Buffer.from(row.payload).toString("base64"), version: Number(row.rev), author: row.name || NO_NAME };
  });

type Loaded = Extract<Awaited<ReturnType<typeof load>>, { state: "ok" }>;
function open(code: string, { box, payload, version, author }: Loaded): SharedBank {
  const bank = JSON.parse(unseal(Buffer.from(payload, "base64"), box)) as SavedBank;
  return { id: joinedId(code), code, version, author, title: bank.title, grade: bank.grade, subject: bank.subject, questions: sharedQuestions(bank) };
}

/** 這個代碼現在能不能用 */
export const isShared = async (code: string) => (await load(code)).state === "ok";

/** cachedOnly：全站猜錯太多次時不查資料庫，快取裡沒有就丟 NotCached */
export async function readBank(code: string, cachedOnly = false): Promise<SharedBank | "closed" | "removed"> {
  const found = await load(code, { cachedOnly });
  return found.state === "ok" ? open(code, found) : found.state;
}

/** 加入過的題庫有沒有新的。id 對不上代碼的跳過：不能拿這裡來猜代碼 */
export async function followBanks(asked: FollowRequest["banks"]): Promise<FollowResponse> {
  const banks: FollowResponse["banks"] = [];
  let bytes = 0;
  let next = 0;
  const changes = await changedAt(asked.map((b) => joinedId(b.code)));
  for (; next < asked.length; next++) {
    const { id, code, version } = asked[next];
    if (id !== joinedId(code)) continue;
    const found = await load(code, { changed: changes[next] });
    if (found.state !== "ok") banks.push({ id, state: found.state });
    // 快取偶爾比對方手上的舊，舊的不送
    else if (found.version <= version) banks.push({ id, state: "same", author: found.author });
    else {
      if (bytes && bytes + found.payload.length > PAGE_BYTES) break;
      bytes += found.payload.length;
      banks.push({ id, state: "new", bank: open(code, found) });
    }
  }
  return { banks, next };
}
