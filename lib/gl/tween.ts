// 補間：play(ms, run, delay) 之後每一格呼叫 run(k)，k 從 0 走到 1（最後一定會收到 1）。
// still（減少動態）時直接跳到 k = 1。時間用 performance.now()，跟 requestAnimationFrame 的 now 同一條時間軸。
export interface Tweens {
  still: boolean;
  play(ms: number, run: (k: number) => void, delay?: number): void;
  /** 每一格呼叫；回傳這一格有沒有在播（有就要重畫影子） */
  step(now: number): boolean;
  clear(): void;
}

export function createTweens(): Tweens {
  let acts: { at: number; ms: number; run: (k: number) => void }[] = [];
  const tweens: Tweens = {
    still: false,
    play(ms, run, delay = 0) {
      if (tweens.still) { run(1); return; }
      acts.push({ at: performance.now() + delay, ms, run });
    },
    step(now) {
      if (!acts.length) return false;
      acts = acts.filter((a) => {
        if (now < a.at) return true;
        const k = Math.min(1, Math.max(0, (now - a.at) / a.ms));
        a.run(k);
        return k < 1;
      });
      return true;
    },
    clear() { acts = []; },
  };
  return tweens;
}
