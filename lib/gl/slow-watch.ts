// 首頁的降畫質規則（照 three.js 版 scene.js 的 watchSpeed）：掉格先降一次畫質，降完還是慢就放棄 3D。
// 單元頁用的是另一套（viewport.ts，只降不放棄）。
const WARM_UP = 600, SAMPLE = 1500;
/** 兩格隔這麼久是分頁被藏起來過，不是慢 */
const HIDDEN = 1000;

export function createSlowWatch({ slow, tooSlow }: { slow: number; tooSlow: number }) {
  let low = false, last = 0, warm = 0, spent = 0, counted = 0;
  const restart = () => { warm = 0; spent = 0; counted = 0; };
  return {
    /** 剛編 shader、剛載進新東西：前面幾格不算 */
    restart,
    /** 每一格呼叫：該降畫質回 "low"（只有一次），該放棄回 "stop" */
    step(now: number): "low" | "stop" | null {
      const ms = last ? now - last : 0;
      last = now;
      if (!ms) return null;
      if (ms > HIDDEN) { restart(); return null; }
      if (warm < WARM_UP) { warm += ms; return null; }
      spent += ms; counted++;
      if (spent < SAMPLE) return null;
      const average = spent / counted;
      spent = 0; counted = 0;
      if (!low && average > slow) { low = true; restart(); return "low"; }
      return low && average > tooSlow ? "stop" : null;
    },
  };
}
