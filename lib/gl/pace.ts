// 跑不動就降畫質、順了再試著升回來的判斷：只看每格隔多久，回傳要換到第幾階；真的去改畫布的是 viewport.ts。
import { LOWEST, SLOW_MS } from "@/lib/three-quality";

/** 平均每格超過這麼久（約每秒 45 格）就先試降一階。50 Hz 的螢幕是 20 毫秒，不會碰到 */
export const EARLY_MS = 22;
/** 剛開始、剛換畫質：編 shader、載貼圖會卡幾格，不算 */
const WARM_UP = 1200;
/** 每累計這麼久算一次平均 */
const SAMPLE = 1500;
/** 兩格隔這麼久是分頁被藏起來過，不是慢 */
const HIDDEN = 1000;
/** 降了之後每格的時間至少要少這麼多才算有用 */
const BETTER = 0.88;
/** 降過之後連續順這麼久就試升一階：可能只是剛才電腦在忙 */
export const CLIMB_MS = 30_000;
/** 升了又不順，下次等久一點；再不順就是真的弱機，不試了 */
export const RETRY_MS = 120_000;
const MAX_FAILS = 2;

export function createPace(start: number) {
  let level = start, last = 0, warm = 0, spent = 0, counted = 0, slow = 0;
  /** 正在試：從哪一階降下來、那時平均每格多久 */
  let trial: { from: number; ms: number } | null = null;
  /** 試過沒用：螢幕本來就 30 Hz、省電模式，或卡在 CPU。之後只看 SLOW_MS */
  let useless = false;
  /** 平均每格在這以內算順；試過沒用的裝置，那時的速度就是它的順 */
  let fine = EARLY_MS;
  /** 剛試升：順了幾次 */
  let climb: number | null = null;
  /** 連續順了多久、升過沒有、升了又降的次數 */
  let smooth = 0, climbed = false, fails = 0;
  const restart = () => { warm = 0; spent = 0; counted = 0; };
  const go = (next: number) => {
    if (next > level && climbed) { climbed = false; fails++; } // 升回來之後又得降
    level = next; slow = 0; smooth = 0; climb = null; restart();
    return level;
  };

  /** 還沒回到一開始的畫質，順得夠久就升一階 */
  function rise(spell: number): number | null {
    if (level <= start || fails >= MAX_FAILS) return null;
    smooth += spell;
    if (smooth < (fails ? RETRY_MS : CLIMB_MS)) return null;
    const next = go(level - 1);
    climb = 0; climbed = true;
    return next;
  }

  function judge(ms: number, spell: number): number | null {
    if (climb !== null) {
      if (ms > fine) return go(level + 1); // 升了就不順：馬上降回去，不用等第二次
      if (++climb >= 2) climb = null;
      return null;
    }
    if (trial) {
      if (ms <= trial.ms * BETTER) trial = null; // 有用：留在這一階，還是慢就接著往下看
      else if (level < LOWEST) return go(level + 1);
      else {
        const { from } = trial;
        fine = Math.max(EARLY_MS, trial.ms * 1.1);
        trial = null; useless = true;
        return go(from);
      }
    }
    if (ms <= fine) { slow = 0; return rise(spell); }
    smooth = 0;
    if (level >= LOWEST) return null;
    if (ms > SLOW_MS) return go(level + 1); // 慢到這樣就不用試，直接降
    if (useless) { slow = 0; return null; }
    // 連兩次都慢才試：開始遊戲、換場景那一下的卡頓不算
    if (++slow < 2) return null;
    trial = { from: level, ms };
    return go(level + 1);
  }

  return {
    /** 每一格呼叫；要換畫質時回傳新的階數 */
    step(now: number): number | null {
      const ms = last ? now - last : 0;
      last = now;
      if (!ms) return null;
      if (ms > HIDDEN) { restart(); slow = 0; return null; }
      if (warm < WARM_UP) { warm += ms; return null; }
      spent += ms; counted++;
      if (spent < SAMPLE) return null;
      const average = spent / counted, spell = spent;
      spent = 0; counted = 0;
      return judge(average, spell);
    },
  };
}
