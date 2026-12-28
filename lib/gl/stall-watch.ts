// 3D 引擎停住的判斷：worker 每畫一秒送一次 stats（worker-shell.ts），太久沒收到就是停住了。
// 只算時間，不碰畫面與 Sentry；接上引擎與回報在 stall-report.ts。

/** 畫過之後，這麼久沒有新的一格就算停住 */
export const FROZEN_MS = 5000;
/** 還沒畫過：引擎程式可能還在慢網路上下載，等久一點 */
export const START_MS = 15000;
/** 兩次檢查隔這麼久，是電腦睡著或主執行緒卡住，worker 的訊息還排在後面，不能算 */
const GAP = 3000;

export function createStallWatch(now: number, beating: boolean) {
  let last = now, checked = now, alive = beating, stalled = false;
  return {
    /** 多久沒有新的一格 */
    quiet: (at: number) => at - last,
    /** 收到 worker 的回報；剛從停住恢復就回傳停了多久 */
    beat(at: number): number | null {
      const gone = stalled ? at - last : null;
      last = at; alive = true; stalled = false;
      return gone;
    },
    /** 定時呼叫；awake：頁面與畫布都看得到。停住的那一次回傳種類，之後不重複 */
    check(at: number, awake: boolean): "frozen" | "never-started" | null {
      const slept = at - checked > GAP;
      checked = at;
      if (stalled) return null;
      if (!awake || slept) { last = at; return null; }
      if (at - last < (alive ? FROZEN_MS : START_MS)) return null;
      stalled = true;
      return alive ? "frozen" : "never-started";
    },
  };
}

/** 離開 3D 頁時留下的狀況（sessionStorage），重新整理後讀 */
export interface Leaving { path: string; at: number; age: number }
/** 進頁面沒多久就重新整理：畫布停在舊的一格但引擎照常回報時，只剩這個線索 */
export const isQuickReload = (left: Leaving, now: number, path: string) => left.path === path && left.age < 20_000 && now - left.at < 10_000;
