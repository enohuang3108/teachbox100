/**
 * 噪音計草地的規則：安靜就一隻一隻來，太吵就全部跑掉。只管幾隻與什麼時候，怎麼走在 meadow.ts。
 * 時間由外面傳毫秒進來。
 */

export type Zone = "quiet" | "ok" | "loud";

/** 草地上最多幾隻 */
export const MAX_ANIMALS = 12;
/** 第一隻要安靜多久，之後每一隻要等的時間乘上 GROWTH */
const FIRST_MS = 6000;
const GROWTH = 1.28;
/** 連續吵這麼久，動物先抬頭：這時安靜下來牠們就留著 */
export const ALERT_MS = 500;
/** 連續吵這麼久才跑。咳嗽、拉椅子大約半秒，嚇不跑 */
export const FLEE_MS = 1800;
/** 跑光之後要先安靜這麼久，才重新開始算第一隻 */
export const REST_MS = 4000;
/** 分頁切到背景再回來，中間那段不算安靜 */
const MAX_STEP_MS = 250;

export interface Herd {
  count: number;
  /** 動物抬頭警戒中 */
  alert: boolean;
  /** 嚇跑過幾次；變大就是剛剛跑掉 */
  scares: number;
  /** 為了下一隻累積的安靜時間 */
  calm: number;
  /** 吵了多久；沒在吵就用兩倍速度消掉 */
  loud: number;
  /** 還要安靜多久才重新開始算 */
  rest: number;
  at: number | null;
}

export const newHerd = (): Herd => ({ count: 0, alert: false, scares: 0, calm: 0, loud: 0, rest: 0, at: null });

/** 草地上已經有 count 隻，再安靜多久來下一隻：越後面越久 */
export const waitFor = (count: number) => Math.round((FIRST_MS * GROWTH ** count) / 100) * 100;

export function stepHerd(herd: Herd, zone: Zone, now: number): Herd {
  const dt = herd.at === null ? 0 : Math.min(MAX_STEP_MS, Math.max(0, now - herd.at));
  const loud = zone === "loud" ? herd.loud + dt : Math.max(0, herd.loud - dt * 2);
  if (loud >= FLEE_MS) {
    // 沒有動物時一直吵也算在休息時間裡：停下來才開始數
    const scares = herd.scares + (herd.count > 0 ? 1 : 0);
    return { count: 0, alert: false, scares, calm: 0, loud: FLEE_MS, rest: REST_MS, at: now };
  }
  const next = { ...herd, loud, alert: zone === "loud" && loud >= ALERT_MS, at: now };
  // 「還可以」的音量不增不減，累積的安靜時間也留著
  if (zone !== "quiet") return next;
  if (next.rest > 0) return { ...next, rest: Math.max(0, next.rest - dt) };
  if (next.count >= MAX_ANIMALS) return next;
  next.calm += dt;
  const wait = waitFor(next.count);
  return next.calm >= wait ? { ...next, count: next.count + 1, calm: next.calm - wait } : next;
}
