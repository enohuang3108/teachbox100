import "server-only";
import { seal, unseal } from "@/lib/crypt";
import { transaction, type Query } from "@/lib/db";
import { keyOf, LIMITS, MAX_ACCOUNT_BYTES, type Change, type Kind, type SyncRequest, type SyncResponse } from "./items";

/** 一次回應最多放多少：平台的回應上限是 4.5 MB */
const PAGE_BYTES = 2_000_000;
/** 刪除紀錄留最近幾筆；反覆新增刪除不會讓資料表一直長 */
const KEEP_REMOVED = 200;

type Row = { kind: Kind; id: string; updated_at: string | number; rev: string | number; gone: boolean; size: number };

export async function syncLibrary(userId: string, { cursor, changes }: Pick<SyncRequest, "cursor" | "changes">, after?: (query: Query) => Promise<Pick<Change, "kind" | "id">[]>): Promise<Omit<SyncResponse, "user" | "sharing">> {
  return transaction(async (query) => {
    const box = ({ kind, id }: Pick<Change, "kind" | "id">) => `library:${userId}:${kind}:${id}`;
    // 同一個人的兩台裝置排隊寫，份數才算得準、rev 才不會跳過還沒寫完的
    await query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [userId]);
    const { rows } = await query<Row>("select kind, id, updated_at, rev, payload is null as gone, coalesce(octet_length(payload), 0) as size from library where user_id = $1", [userId]);
    const have = new Map(rows.map((row) => [keyOf(row), row]));
    const count: Record<Kind, number> = { bank: 0, roster: 0, lesson: 0 };
    for (const row of rows) if (!row.gone) count[row.kind]++;
    let total = rows.reduce((sum, row) => sum + row.size, 0);

    const rejected: string[] = [];
    const settled = new Set<string>();
    /** 雲端那份比較新：就算對方看過了也要再送一次，不然它會一直重送舊的 */
    const newer: string[] = [];
    // 時鐘快很多的裝置不能永遠贏過別台
    const latest = Date.now() + 5 * 60_000;
    // 先刪再加：滿了之後刪一份、加一份要收得下
    for (const change of [...changes].sort((a, b) => Number(a.data !== null) - Number(b.data !== null))) {
      const key = keyOf(change);
      const old = have.get(key);
      const live = old !== undefined && !old.gone;
      if (old && Number(old.updated_at) > change.updatedAt) {
        newer.push(key);
        continue;
      }
      if (old && Number(old.updated_at) === change.updatedAt && old.gone === (change.data === null)) {
        settled.add(key);
        continue;
      }
      if (change.data && !live && count[change.kind] >= LIMITS[change.kind]) {
        rejected.push(key);
        continue;
      }
      if (!change.data && !old) {
        settled.add(key);
        continue;
      }
      const payload = change.data && seal(JSON.stringify(change.data), box(change));
      const grow = (payload?.length ?? 0) - (old?.size ?? 0);
      // 免費的資料庫大家共用，一個帳號不能塞滿它。變小的照收，才騰得出空間
      if (grow > 0 && total + grow > MAX_ACCOUNT_BYTES) {
        rejected.push(key);
        continue;
      }
      total += grow;
      // 作者改了先不給別人看：蓋掉之前把別人正在看的那一版留下來。已經留過的不動；被停用在等管理者的也留，他審的是原本那一版
      if (change.kind === "bank" && (change.data as { behind?: true } | null)?.behind) {
        await query(
          `update bank_shares s set published = l.payload, published_rev = l.rev from library l
           where s.user_id = $1 and s.bank_id = $2 and s.choice in ('share', 'link') and s.published is null and l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id and l.payload is not null`,
          [userId, change.id],
        );
        // 雲端那份已經被別台刪掉，沒有舊版可以留：改成只有自己，草稿才不會公開
        if (!live) await query("update bank_shares set choice = null where user_id = $1 and bank_id = $2 and published is null", [userId, change.id]);
      }
      await query(
        `insert into library (user_id, kind, id, payload, updated_at) values ($1, $2, $3, $4, $5)
         on conflict (user_id, kind, id) do update set payload = excluded.payload, updated_at = excluded.updated_at, rev = nextval('library_rev')`,
        [userId, change.kind, change.id, payload, Math.min(change.updatedAt, latest)],
      );
      count[change.kind] += Number(change.data !== null) - Number(live);
      settled.add(key);
    }
    if (rows.length > KEEP_REMOVED) {
      await query(
        "delete from library where user_id = $1 and payload is null and rev not in (select rev from library where user_id = $1 and payload is null order by rev desc limit $2)",
        [userId, KEEP_REMOVED],
      );
    }

    // 要跟改動一起成功的事，例如判斷題庫能不能共享。它又改過的，剛收下的也要送回去
    for (const item of (await after?.(query)) ?? []) settled.delete(keyOf(item));

    const news = await query<{ kind: Kind; id: string; updated_at: string; rev: string; size: number }>(
      "select kind, id, updated_at, rev, coalesce(octet_length(payload), 0) as size from library where user_id = $1 and (rev > $2 or kind || ':' || id = any($3)) order by rev",
      [userId, cursor, newer],
    );
    // 剛收下的就是對方那一份，不用再送回去
    const page: typeof news.rows = [];
    let bytes = 0;
    let more = false;
    for (const row of news.rows) {
      if (!settled.has(keyOf(row))) {
        if (page.length && bytes + row.size > PAGE_BYTES) {
          more = true;
          break;
        }
        page.push(row);
        bytes += row.size;
      }
      cursor = Math.max(cursor, Number(row.rev));
    }
    // 內容一次拿齊：一份一份查，新裝置第一次同步就要來回幾十趟
    const found = page.length
      ? await query<{ kind: Kind; id: string; payload: Uint8Array | null }>(
          "select l.kind, l.id, l.payload from unnest($2::text[], $3::text[]) as t (kind, id) join library l on l.user_id = $1 and l.kind = t.kind and l.id = t.id",
          [userId, page.map((row) => row.kind), page.map((row) => row.id)],
        )
      : { rows: [] };
    const payloads = new Map(found.rows.map((row) => [keyOf(row), row.payload]));
    const items = page.map((row): Change => {
      const payload = payloads.get(keyOf(row));
      if (payload === undefined) throw new Error("library row vanished");
      const updatedAt = Number(row.updated_at);
      // 時間以資料庫的為準：時鐘快的裝置存的，內容裡還寫著未來的時間，拿到的人會以為自己改過、又送回來
      return { kind: row.kind, id: row.id, updatedAt, data: payload && { ...JSON.parse(unseal(Buffer.from(payload), box(row))), updatedAt } };
    });
    return { items, cursor, more, rejected };
  });
}
