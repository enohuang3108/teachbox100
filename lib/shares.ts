import "server-only";
import { digest, seal, unseal } from "@/lib/crypt";
import { db } from "@/lib/db";
import { changedAt, peekShortLink } from "@/lib/short-link";
import type { ShareUnit } from "@/lib/share/units";
import { cached } from "@/lib/library/cached";
import { revalidateTag } from "next/cache";
import { randomBytes } from "node:crypto";

const DAY = 60 * 60 * 24;
const ID_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"; // 去掉 0O1lI，手抄不會看錯

const toId = (bytes: Uint8Array) =>
  Array.from(bytes.subarray(0, 8), (b) => ID_CHARS[b % ID_CHARS.length]).join("");
/** 變動紀錄的名字。代碼看得到名單，不能放進 Redis 的 key */
export const shareMark = (id: string) => `share-${digest(`share-mark:${id}`).toString("hex").slice(0, 24)}`;

export interface Share {
  unit: string;
  hash: string;
  /** null 是沒有期限：登入後分享的課程，老師自己停止才失效 */
  expiresAt: number | null;
}

// 正式站留一年；本機與 preview 的測試連結 30 天就好
export const keepDays = () => (process.env.VERCEL_ENV === "production" ? 365 : 30);

/** 一天內分享過的同一份：直接給那個連結，不用再寫一次。hash 的要求同 createShare */
export async function findShare(unit: ShareUnit, hash: string) {
  const mark = digest(`${unit}#${hash}`);
  const { rows } = await db().query<{ id: string; expires_at: Date }>(
    "select id, expires_at from shares where id = $1 and digest = $2 and expires_at > now() + make_interval(days => $3)",
    [toId(mark), mark, keepDays() - 1],
  );
  return rows[0] ? { id: rows[0].id, expiresAt: rows[0].expires_at.getTime() } : null;
}

/**
 * 同一份設定再分享一次拿到同一個連結，期限重新算。
 * hash 要先由伺服器重新編碼過，不同瀏覽器的 deflate 輸出可能不一樣。
 */
export async function createShare(unit: ShareUnit, hash: string): Promise<{ id: string; expiresAt: number }> {
  const mark = digest(`${unit}#${hash}`);
  // 過期的偶爾清一次就好，不用每次分享都多寫一次
  if (Math.random() < 0.02) await db().query("delete from shares where expires_at < now()");
  // 前 8 碼撞到別份內容（機率極低）就退回隨機 id
  for (const id of [toId(mark), toId(randomBytes(8)), toId(randomBytes(8))]) {
    const { rows } = await db().query<{ expires_at: Date }>(
      `insert into shares (id, unit, digest, payload, expires_at)
       values ($1, $2, $3, $4, now() + make_interval(days => $5))
       on conflict (id) do update set expires_at = greatest(shares.expires_at, excluded.expires_at)
       where shares.digest = excluded.digest
       returning expires_at`,
      [id, unit, mark, seal(hash, id), keepDays()],
    );
    if (rows[0]) {
      revalidateTag(shareMark(id));
      return { id, expiresAt: rows[0].expires_at.getTime() };
    }
  }
  throw new Error("share id collision");
}

class Missing extends Error {}

/** 課程的連結（lib/library/links.ts）用的一列。沒給 id 就抽一個 */
export const ownShare = (unit: ShareUnit, hash: string, id = toId(randomBytes(8))) => ({ id, digest: digest(`${unit}#${hash}`), payload: seal(hash, id) });

async function read(id: string) {
  const { rows } = await db().query<{ unit: string; payload: Buffer; expires_at: Date | null }>("select unit, payload, expires_at from shares where id = $1", [id]);
  // 用丟的，才不會把「找不到」也快取起來
  if (!rows[0]) throw new Missing();
  return { unit: rows[0].unit, payload: Buffer.from(rows[0].payload).toString("base64"), expiresAt: rows[0].expires_at?.getTime() ?? null };
}
/** 讀過一次就不再叫醒資料庫；課程的連結更新或收回過就重讀。快取裡放的是密文。Redis 連不上時直接查資料庫，不能拿可能收回了的 */
async function load(id: string) {
  const mark = shareMark(id);
  let last: number;
  try {
    [last] = await changedAt([mark]);
  } catch {
    return read(id);
  }
  return cached({ key: ["share", id], mark, changed: last, maxAge: DAY }, () => read(id));
}

/** 找不到或過期回 null；資料庫連不上會丟錯，別當成找不到 */
export async function readShare(id: string): Promise<Share | null> {
  try {
    const row = await load(id);
    if (row.expiresAt !== null && row.expiresAt < Date.now()) return null;
    return { unit: row.unit, hash: unseal(Buffer.from(row.payload, "base64"), id), expiresAt: row.expiresAt };
  } catch (error) {
    // 2026-12 以前的短連結在 Redis；Neon 出問題時它們照樣要打得開
    const old = await peekShortLink(id);
    if (old) return old;
    if (error instanceof Missing) return null;
    throw error;
  }
}
