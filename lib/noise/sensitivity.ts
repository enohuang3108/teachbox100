/**
 * 敏感度刻度尺一共 16 格，存的是「太吵的門檻」，一格是 5。
 * 左邊（下面）門檻低、最敏感，跟柵欄同一個方向：音量往右長，碰到把手就是太吵。
 */
const LOW = 20, STEP = 5;
export const LAST = 15;

export const limitAt = (at: number) => LOW + at * STEP;
/** 門檻在第幾格；以前存的 67 這種值算最近的那一格 */
export const sensitivityOf = (limit: number) => Math.min(LAST, Math.max(0, Math.round((limit - LOW) / STEP)));

/** 每一種說法從第幾格開始 */
const WORDS = [
  [0, "非常敏感"], [2, "敏感"], [5, "有點敏感"], [7, "普通"], [10, "不太敏感"], [12, "不敏感"], [14, "非常不敏感"],
] as const;
export const wordAt = (at: number) => WORDS.findLast(([from]) => at >= from)![1];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/**
 * 音量 0..100 畫在刻度尺的哪裡。刻度只有 20..95，兩頭超出去的畫在留白裡：
 * ruler 是刻度走了幾成，pad 是用掉幾份留白（0..2）
 */
export function levelOnRuler(level: number) {
  const high = limitAt(LAST);
  return { ruler: clamp((level - LOW) / (high - LOW)), pad: clamp(level / LOW) + clamp((level - high) / (100 - high)) };
}
