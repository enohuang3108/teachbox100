import "server-only";
import { digest, seal, unseal } from "@/lib/crypt";
import { db } from "@/lib/db";
import { peekShortLink } from "@/lib/short-link";
import type { ShareUnit } from "@/lib/share/units";
import { revalidateTag, unstable_cache } from "next/cache";
import { randomBytes } from "node:crypto";

const DAY = 60 * 60 * 24;
const ID_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"; // 去掉 0O1lI，手抄不會看錯

const toId = (bytes: Uint8Array) =>
  Array.from(bytes.subarray(0, 8), (b) => ID_CHARS[b % ID_CHARS.length]).join("");
const tag = (id: string) => `share:${id}`;

export interface Share {
  unit: string;
  hash: string;
  expiresAt: number;
}

/**
 * 同一份設定再分享一次拿到同一個連結，期限重新算。
 * hash 要先由伺服器重新編碼過，不同瀏覽器的 deflate 輸出可能不一樣。
 */
export async function createShare(unit: ShareUnit, hash: string): Promise<{ id: string; expiresAt: number }> {
  const mark = digest(`${unit}#${hash}`);
  // 正式站留一年；本機與 preview 的測試連結 30 天就好
  const days = process.env.VERCEL_ENV === "production" ? 365 : 30;
  // 過期的偶爾清一次就好，不用每次分享都多寫一次
  if (Math.random() < 0.02) await db().query("delete from shares where expires_at < now()");
  // 前 8 碼撞到別份內容（機率極低）就退回隨機 id
  for (const id of [toId(mark), toId(randomBytes(8)), toId(randomBytes(8))]) {
    // 期限才剛算過就不再寫一次：連按分享不佔寫入
    const known = await db().query<{ expires_at: Date }>(
      "select expires_at from shares where id = $1 and digest = $2 and expires_at > now() + make_interval(days => $3)",
      [id, mark, days - 1],
    );
    if (known.rows[0]) return { id, expiresAt: known.rows[0].expires_at.getTime() };
    const { rows } = await db().query<{ expires_at: Date }>(
      `insert into shares (id, unit, digest, payload, expires_at)
       values ($1, $2, $3, $4, now() + make_interval(days => $5))
       on conflict (id) do update set expires_at = greatest(shares.expires_at, excluded.expires_at)
       where shares.digest = excluded.digest
       returning expires_at`,
      [id, unit, mark, seal(hash, id), days],
    );
    if (rows[0]) {
      revalidateTag(tag(id));
      return { id, expiresAt: rows[0].expires_at.getTime() };
    }
  }
  throw new Error("share id collision");
}

class Missing extends Error {}

/** 內容不會變，讀過一次就不再叫醒資料庫；快取裡放的是密文 */
const load = (id: string) =>
  unstable_cache(
    async () => {
      const { rows } = await db().query<{ unit: string; payload: Buffer; expires_at: Date }>(
        "select unit, payload, expires_at from shares where id = $1",
        [id],
      );
      // 用丟的，才不會把「找不到」也快取起來
      if (!rows[0]) throw new Missing();
      return { unit: rows[0].unit, payload: Buffer.from(rows[0].payload).toString("base64"), expiresAt: rows[0].expires_at.getTime() };
    },
    ["share", id],
    { tags: [tag(id)], revalidate: DAY },
  )();

/** 找不到或過期回 null；資料庫連不上會丟錯，別當成找不到 */
export async function readShare(id: string): Promise<Share | null> {
  try {
    const row = await load(id);
    if (row.expiresAt < Date.now()) return null;
    return { unit: row.unit, hash: unseal(Buffer.from(row.payload, "base64"), id), expiresAt: row.expiresAt };
  } catch (error) {
    // 2026-12 以前的短連結在 Redis；Neon 出問題時它們照樣要打得開
    const old = await peekShortLink(id);
    if (old) return old;
    if (error instanceof Missing) return null;
    throw error;
  }
}
