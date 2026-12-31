
import { useEffect, useMemo, useState } from "react";
import type { StoneBoard } from "./PasswordStage";

/** 每一步停多久；最後破解那一步多停一會，看得到立石一根根亮起 */
const STEP_MS = 1500;
const SOLVED_MS = 7500;

/**
 * 設定頁石台上的示範：用老師設的範圍演「石頭放錯洞，發光的洞就變少」，最後放進密碼的洞、魔法陣亮起、立石點陣，再從頭來。
 * active 為 false（遊戲開始了）就停。減少動態時停在整段範圍不動。
 */
export function useDemoBoard(low: number, high: number, active: boolean): StoneBoard {
  const steps = useMemo(() => narrowing(low, high), [low, high]);
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = 0, timer = 0;
    const next = () => {
      n = (n + 1) % steps.length;
      setI(n);
      timer = window.setTimeout(next, steps[n].solved !== null ? SOLVED_MS : STEP_MS);
    };
    timer = window.setTimeout(next, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [steps, active]);
  return steps[i] ?? steps[0];
}

/** 一路猜偏一點、範圍一路縮小，最後猜中 */
function narrowing(low: number, high: number): StoneBoard[] {
  const secret = Math.round(low + (high - low) * 0.62);
  const base = { low, high, picking: false, lost: null };
  const stones: number[] = [];
  const steps: StoneBoard[] = [{ ...base, rangeLow: low, rangeHigh: high, guess: null, solved: null, stones: [] }];
  let range = { low, high };
  while (steps.length < 6) {
    // 每次猜在剩下範圍的四成處，偏離密碼就縮掉那一側
    const guess = Math.round(range.low + (range.high - range.low) * 0.4);
    if (guess === secret) break;
    range = guess < secret ? { low: guess + 1, high: range.high } : { low: range.low, high: guess - 1 };
    stones.push(guess);
    steps.push({ ...base, rangeLow: range.low, rangeHigh: range.high, guess, solved: null, stones: [...stones] });
  }
  steps.push({ ...base, rangeLow: range.low, rangeHigh: range.high, guess: secret, solved: secret, stones: [...stones] });
  return steps;
}
