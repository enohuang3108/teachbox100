// 首頁的降畫質規則：什麼時候降、什麼時候升回來跟單元頁同一套（pace.ts）；首頁另外多一步，降到底還是很慢就放棄 3D。
import { createPace } from "@/lib/gl/pace";
import { LOWEST } from "@/lib/three-quality";

const WARM_UP = 600, SAMPLE = 2700;
/** 兩格隔這麼久是分頁被藏起來過，不是慢 */
const HIDDEN = 1000;

export function createSlowWatch({ tooSlow, start = 0 }: { tooSlow: number; start?: number }) {
  const pace = createPace(start);
  let level = start, last = 0, warm = 0, spent = 0, counted = 0;
  /** 給 pace 看的時鐘：不該算的時間不往前走 */
  let clock = 1;
  return {
    /** 剛編 shader、剛載進新東西、停了一陣子沒畫：前面幾格不算 */
    restart() { warm = 0; spent = 0; counted = 0; },
    /** 每一格呼叫：要換畫質回傳新的階數，該放棄 3D 回 "stop" */
    step(now: number): number | "stop" | null {
      const ms = last ? now - last : 0;
      last = now;
      if (!ms) return null;
      if (ms > HIDDEN) { warm = 0; spent = 0; counted = 0; return null; }
      if (warm < WARM_UP) { warm += ms; return null; }
      const next = pace.step((clock += ms));
      if (next !== null) { level = next; spent = 0; counted = 0; return next; }
      if (level < LOWEST) return null;
      spent += ms; counted++;
      if (spent < SAMPLE) return null;
      const average = spent / counted;
      spent = 0; counted = 0;
      return average > tooSlow ? "stop" : null;
    },
  };
}
