import "server-only";
import { digest, unseal } from "@/lib/crypt";
import { db } from "@/lib/db";
import { activeQuestions, type SavedBank } from "@/lib/questions/library";
import { revalidateTag, unstable_cache } from "next/cache";
import { randomInt } from "node:crypto";
import { CODE_CHARS, JOINED, NO_NAME, type FollowRequest, type FollowResponse, type SharedBank, type Sharing } from "./bank-code";
import type { Change } from "./items";

/** 一次回應最多放多少：平台的回應上限是 4.5 MB */
const PAGE_BYTES = 2_000_000;
/** 作者改了會馬上清掉快取；這是清除剛好跟讀取撞在一起時，舊的最多留多久 */
const HOUR = 60 * 60;

const tag = (code: string) => `bank-code:${code}`;
const forget = (codes: string[]) => codes.forEach((code) => revalidateTag(tag(code)));
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

/** 加入的題庫在別人裝置上的 id。算不出來就代表代碼不是我們給的 */
export const joinedId = (code: string) => JOINED + digest(`bank-code:${code}`).toString("hex").slice(0, 24);

/** 這位老師每份題庫的代碼。登入後預設就是分享中：還沒有代碼的在這裡補上 */
export async function readSharing(userId: string): Promise<Sharing> {
  for (let tries = 0; ; tries++) {
    const { rows } = await db().query<{ id: string; code: string | null; open: boolean | null }>(
      `select l.id, s.code, s.open from library l
       left join bank_shares s on s.user_id = l.user_id and s.bank_id = l.id
       where l.user_id = $1 and l.kind = 'bank' and l.payload is not null and l.id not like $2`,
      [userId, `${JOINED}%`],
    );
    const missing = rows.filter((row) => !row.code).map((row) => row.id);
    if (!missing.length) {
      const author = await db().query<{ name: string }>("select name from authors where user_id = $1", [userId]);
      return { author: author.rows[0]?.name ?? "", banks: Object.fromEntries(rows.map((row) => [row.id, { code: row.code!, open: row.open! }])) };
    }
    if (tries === 5) throw new Error("bank code collision");
    // 撞到別人的代碼、或另一台裝置同時補過，就再讀一次看還缺哪些
    const codes = missing.map(newCode);
    await db().query(
      "insert into bank_shares (code, user_id, bank_id) select code, $1, id from unnest($2::text[], $3::text[]) as fresh (code, id) on conflict do nothing",
      [userId, codes, missing],
    );
    forget(codes); // 有人猜過這個代碼時，「沒有」也存在快取裡
  }
}

/** 作者的題庫存好之後叫：加入的人下次就拿到新的 */
export async function banksChanged(userId: string, changes: Change[]) {
  const ids = changes.filter((c) => c.kind === "bank" && !c.id.startsWith(JOINED)).map((c) => c.id);
  if (!ids.length) return;
  const { rows } = await db().query<{ code: string }>("select code from bank_shares where user_id = $1 and bank_id = any($2)", [userId, ids]);
  forget(rows.map((row) => row.code));
}

/** 開關一份題庫的分享；不是自己的、還沒有代碼的回 false */
export async function setOpen(userId: string, bankId: string, open: boolean) {
  const { rows } = await db().query<{ code: string }>("update bank_shares set open = $3 where user_id = $1 and bank_id = $2 returning code", [userId, bankId, open]);
  forget(rows.map((row) => row.code));
  return rows.length > 0;
}

const codesOf = async (userId: string) =>
  (await db().query<{ code: string }>("select code from bank_shares where user_id = $1", [userId])).rows.map((row) => row.code);

export async function setAuthor(userId: string, name: string) {
  if (name) await db().query("insert into authors (user_id, name) values ($1, $2) on conflict (user_id) do update set name = excluded.name", [userId, name]);
  else await db().query("delete from authors where user_id = $1", [userId]);
  forget(await codesOf(userId));
}

export async function deleteUser(userId: string) {
  // 刪掉之後就查不到代碼了，先記著才清得掉快取
  const codes = await codesOf(userId);
  await db().query('delete from "user" where id = $1', [userId]);
  forget(codes);
}

/** 快取裡放的是密文；沒有這個代碼、作者關掉或刪掉都是 null，一樣存起來 */
const load = (code: string) =>
  unstable_cache(
    async () => {
      const { rows } = await db().query<{ user_id: string; bank_id: string; payload: Uint8Array; rev: string | number; name: string | null }>(
        `select s.user_id, s.bank_id, l.payload, l.rev, a.name from bank_shares s
         join library l on l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id
         left join authors a on a.user_id = s.user_id
         where s.code = $1 and s.open and l.payload is not null`,
        [code],
      );
      const row = rows[0];
      return row ? { box: `library:${row.user_id}:bank:${row.bank_id}`, payload: Buffer.from(row.payload).toString("base64"), version: Number(row.rev), author: row.name ?? NO_NAME } : null;
    },
    ["bank-code", code],
    { tags: [tag(code)], revalidate: HOUR },
  )();

type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;
function open(code: string, { box, payload, version, author }: Loaded): SharedBank {
  const bank = JSON.parse(unseal(Buffer.from(payload, "base64"), box)) as SavedBank;
  // 作者停用的題目不給，跟分享連結一樣；全部停用就當成沒停用
  const active = activeQuestions(bank);
  return { id: joinedId(code), code, version, author, title: bank.title, questions: active.length ? active : bank.questions };
}

export async function readBank(code: string): Promise<SharedBank | null> {
  const found = await load(code);
  return found && open(code, found);
}

/** 加入過的題庫有沒有新的。id 對不上代碼的跳過：不能拿這裡來猜代碼 */
export async function followBanks(asked: FollowRequest["banks"]): Promise<FollowResponse> {
  const banks: FollowResponse["banks"] = [];
  let bytes = 0;
  let next = 0;
  for (; next < asked.length; next++) {
    const { id, code, version } = asked[next];
    if (id !== joinedId(code)) continue;
    const found = await load(code);
    if (!found) banks.push({ id, state: "closed" });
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
