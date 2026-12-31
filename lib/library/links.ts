import "server-only";
import { db, transaction, type Query } from "@/lib/db";
import type { ShareUnit } from "@/lib/share/units";
import { ownShare, shareMark } from "@/lib/shares";
import { changed } from "./cached";
import type { LessonLinks } from "./items";
import { lockUser } from "./settle";

/**
 * 課程的分享連結：一堂課一個，網址固定，改了課程按更新才換內容，收回就再也打不開；沒有期限。
 * 一律先記「變動過」再動資料庫：這之後 60 秒內開始的讀取都不留用（cached.ts），記不進去就整個不做，老師看得到失敗、可以再按。
 */
const forget = (ids: string[]) => changed(ids.map(shareMark));

export async function readLinks(userId: string): Promise<LessonLinks> {
  const { rows } = await db().query<{ lesson_id: string; id: string; basis: string }>("select lesson_id, id, basis from shares where user_id = $1", [userId]);
  return Object.fromEntries(rows.map((row) => [row.lesson_id, { id: row.id, basis: row.basis }]));
}

/** 打開分享，或把內容換成現在的。沒有這堂課（還沒同步、刪掉了）回 false。hash 要先由伺服器重新編碼過 */
export async function saveLink(userId: string, lessonId: string, unit: ShareUnit, hash: string, basis: string) {
  return transaction(async (query) => {
    await lockUser(query, userId);
    const lesson = await query("select 1 from library where user_id = $1 and kind = 'lesson' and id = $2 and payload is not null", [userId, lessonId]);
    if (!lesson.rows.length) return false;
    const { rows } = await query<{ id: string }>("select id from shares where user_id = $1 and lesson_id = $2", [userId, lessonId]);
    if (rows[0]) {
      const { id } = rows[0];
      await forget([id]);
      const { digest, payload } = ownShare(unit, hash, id);
      await query("update shares set unit = $2, digest = $3, payload = $4, basis = $5 where id = $1", [id, unit, digest, payload, basis]);
      return true;
    }
    for (let tries = 0; tries < 5; tries++) {
      // 亂數，不用內容算：收回再打開要是新的網址，兩位老師分享一樣的內容也各自一個
      const { id, digest, payload } = ownShare(unit, hash);
      const made = await query(
        `insert into shares (id, unit, digest, payload, expires_at, user_id, lesson_id, basis) values ($1, $2, $3, $4, null, $5, $6, $7)
         on conflict (id) do nothing returning 1`,
        [id, unit, digest, payload, userId, lessonId, basis],
      );
      if (made.rows.length) return true;
    }
    throw new Error("share id collision");
  });
}

/** 收回這幾堂課的連結；null 是全部 */
export async function dropLinks(query: Query, userId: string, lessonIds: string[] | null) {
  if (lessonIds && !lessonIds.length) return;
  const { rows } = await query<{ id: string }>("select id from shares where user_id = $1 and ($2::text[] is null or lesson_id = any($2))", [userId, lessonIds]);
  if (!rows.length) return;
  const ids = rows.map((row) => row.id);
  await forget(ids);
  await query("delete from shares where id = any($1)", [ids]);
}
/** 刪掉的課程，連結跟著收回。離線時刪的、別台之後又改過的課還在，連結也留著 */
export async function dropDeleted(query: Query, userId: string, lessonIds: string[]) {
  if (!lessonIds.length) return;
  const { rows } = await query<{ id: string }>("select id from library where user_id = $1 and kind = 'lesson' and id = any($2) and payload is not null", [userId, lessonIds]);
  const live = new Set(rows.map((row) => row.id));
  await dropLinks(query, userId, lessonIds.filter((id) => !live.has(id)));
}
export const closeLink = (userId: string, lessonId: string) =>
  transaction(async (query) => {
    await lockUser(query, userId);
    await dropLinks(query, userId, [lessonId]);
  });
