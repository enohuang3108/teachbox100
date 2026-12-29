/**
 * 分享連結的共用層：各單元把設定寫成純文字（不用 JSON：欄位名與引號在題庫裡佔掉約三成），
 * 這裡負責 deflate-raw → base64url，前面加 `setup=`。存進資料庫的是這一串；
 * 2026-12 以前的完整連結把它直接放在網址 `#` 後面，要一直解得開。
 *
 * 文字格式慣例：記錄以 RS 分隔、欄位以 US 分隔、欄位內清單以 GS 分隔；
 * 第一筆記錄的第一欄是版本號，改格式就加版本 —— 舊連結還在別人手上。
 */

export const SHARE_KEY = "setup=";
/** 一份分享的上限；文字設定都只有幾 KB（大富翁 40 題約 2KB），會碰到的只有翻牌照片 */
export const SHARE_MAX_HASH = 256_000;
/** 解壓後的上限：小小一包可以解出上千倍，內容是別人給的，不能讓它吃光記憶體 */
const MAX_TEXT = 1_000_000;
/** 分隔字元的上限：幾 KB 可以解出上百萬個空欄位，切開它們很花 CPU。題庫一題約 10 個，五千題都還夠 */
const MAX_MARKS = 50_000;
function tooManyMarks(bytes: Uint8Array) {
  let marks = 0;
  for (const b of bytes) if (b >= 0x1d && b <= 0x1f && ++marks > MAX_MARKS) return true;
  return false;
}
export const RS = "\x1e";
export const US = "\x1f";
export const GS = "\x1d";

export interface ShareCodec<T> {
  /** 回傳放在 # 後面的字串（含 setup= 前綴） */
  encode: (setup: T) => Promise<string>;
  /** 連結是別人給的，壞掉或格式不對一律回 null，不讓它弄壞老師本機的設定 */
  decode: (hash: string) => Promise<T | null>;
  /**
   * 分享前在瀏覽器端整理一次（例如壓縮照片），只影響連結，不動老師本機的設定。
   * 伺服器重新編碼時不會呼叫。
   */
  prepare: (setup: T) => Promise<T>;
}

// 使用者文字裡剛好有分隔字元會切錯欄位，先拿掉（正常輸入不會有這些控制字元）
// oxlint-disable-next-line no-control-regex -- 要比對的就是分隔用的控制字元
export const clean = (s: string) => s.replace(/[\x1d-\x1f]/g, "");

export function fail(): never {
  throw new Error("bad share payload");
}

export function num(s: string | undefined): number {
  const n = Number(s);
  return s === undefined || s === "" || !Number.isFinite(n) ? fail() : n;
}

export const flag = (b: boolean) => (b ? "1" : "0");
export const readFlag = (s: string | undefined) =>
  s === "1" ? true : s === "0" ? false : fail();

/** 切成記錄與欄位，並檢查第一欄的版本號 */
export function rows(text: string, version: string): string[][] {
  const all = text.split(RS).map((r) => r.split(US));
  if (all[0][0] !== version) fail();
  return all;
}

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  stream: GenericTransformStream,
) {
  let size = 0;
  const limit = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.length;
      if (size > MAX_TEXT) controller.error(new Error("share payload too large"));
      else controller.enqueue(chunk);
    },
  });
  const out = new Blob([bytes]).stream().pipeThrough(stream).pipeThrough(limit);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export function defineCodec<T>(
  serialize: (setup: T) => string,
  parse: (text: string) => T,
  prepare: (setup: T) => Promise<T> = async (setup) => setup,
): ShareCodec<T> {
  return {
    prepare,
    async encode(setup) {
      const text = new TextEncoder().encode(serialize(setup));
      const packed = await pipe(text, new CompressionStream("deflate-raw"));
      // 不用 fromCharCode(...packed)：題庫大時展開參數會爆 call stack
      let bin = "";
      for (const b of packed) bin += String.fromCharCode(b);
      const b64 = btoa(bin);
      return (
        SHARE_KEY +
        b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
      );
    },
    async decode(hash) {
      const raw = hash.replace(/^#/, "");
      if (!raw.startsWith(SHARE_KEY)) return null;
      try {
        const b64 = raw
          .slice(SHARE_KEY.length)
          .replace(/-/g, "+")
          .replace(/_/g, "/");
        const packed = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const text = await pipe(packed, new DecompressionStream("deflate-raw"));
        return tooManyMarks(text) ? null : parse(new TextDecoder().decode(text));
      } catch {
        return null;
      }
    },
  };
}
