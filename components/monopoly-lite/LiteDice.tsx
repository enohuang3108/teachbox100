"use client";

import { useEffect, useRef, useState } from "react";
import { engineOf, type EngineState } from "@/lib/gl/shell";
import { HEADROOM } from "@/lib/monopoly/dice-throw";
import { monopoly } from "./unit";

interface Table { id: number; canvas: HTMLCanvasElement; used: boolean }
// 骰子的畫布重複使用：每擲一次開一個 WebGL 的話，瀏覽器超過上限會收走最舊的，島就不見了
const pools = new WeakMap<EngineState, Table[]>();
let ids = 0, throws = 0;
/** worker 沒有回報（檔案載不到、worker 出錯）時最多等多久，才改用平面的骰子字讓遊戲走下去 */
const PATIENCE = 8000;

function borrow(lite: EngineState): Table {
  let pool = pools.get(lite);
  if (!pool) pools.set(lite, (pool = []));
  let table = pool.find((t) => !t.used);
  if (!table) {
    const canvas = document.createElement("canvas"), id = ++ids, off = canvas.transferControlToOffscreen();
    canvas.className = "block";
    lite.worker.postMessage({ type: "dice-canvas", table: id, canvas: off }, [off]);
    pool.push((table = { id, canvas, used: false }));
  }
  table.used = true;
  return table;
}

/** DiceScene（three.js）的替身，props 與 DOM 一樣：骰子在 worker 裡畫（dice.ts） */
export function LiteDice({ values, onLand, onComplete, still = false }: { values: number[]; onLand?: () => void; onComplete?: () => void; still?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const complete = useRef(onComplete), land = useRef(onLand);
  useEffect(() => { complete.current = onComplete; land.current = onLand; }, [onComplete, onLand]);
  const [failed, setFailed] = useState(false);
  const [settled, setSettled] = useState(false);
  const key = values.join(",");

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let finished = false, landed = still;
    const touch = () => { if (!landed) { landed = true; land.current?.(); } };
    const finish = (broken: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(patience);
      if (broken) setFailed(true);
      touch(); // 沒有動畫時，結果出來就是落地
      setSettled(true);
      complete.current?.();
    };
    setFailed(false); setSettled(false);
    const lite = engineOf(monopoly.key), patience = setTimeout(() => finish(true), PATIENCE);
    if (!lite) {
      // 沒有 OffscreenCanvas：晚一拍回報，跟載不到模型時一樣
      const soon = setTimeout(() => finish(true), 0);
      return () => { finished = true; clearTimeout(soon); clearTimeout(patience); };
    }
    const table = borrow(lite), seq = ++throws;
    container.append(table.canvas);
    const size = () => {
      const width = container.clientWidth, height = container.clientHeight;
      Object.assign(table.canvas.style, { width: `${width}px`, height: `${height}px` }); // 整數 px，外框是小數寬時不會被拉糊
      return { width, height, dpr: devicePixelRatio || 1 };
    };
    const onMessage = ({ data }: MessageEvent) => {
      if (data.table !== table.id || data.seq !== seq) return;
      if (data.type === "dice-land") touch();
      else if (data.type === "dice-done") { setFailed(false); finish(false); }
      else if (data.type === "dice-fail") {
        // 這張畫布的 WebGL 不能用了，下次擲換一張新的
        const pool = pools.get(lite)!;
        pool.splice(pool.indexOf(table), 1);
        table.canvas.remove();
        finish(true);
      }
    };
    lite.worker.addEventListener("message", onMessage);
    lite.worker.postMessage({ type: "dice-throw", table: table.id, seq, values: key.split(",").map(Number), still, ...size() });
    const observer = new ResizeObserver(() => lite.worker.postMessage({ type: "dice-size", table: table.id, ...size() }));
    observer.observe(container);
    return () => {
      finished = true;
      clearTimeout(patience);
      observer.disconnect();
      lite.worker.removeEventListener("message", onMessage);
      lite.worker.postMessage({ type: "dice-stop", table: table.id });
      table.canvas.remove();
      table.used = false;
    };
  }, [key, still]);

  return <div className="relative h-64 w-full" role="img" aria-label={settled ? `擲出 ${values.join("、")} 點` : "骰子拋起、落地翻滾中"}>
    {/* 往上多留一截，骰子拋高時蓋過上面的頭像 */}
    <div ref={host} className="pointer-events-none absolute inset-x-0 bottom-0 z-(--z-base)" style={{ height: `${HEADROOM * 100}%` }} aria-hidden="true" />
    {failed && <div className="absolute inset-0 flex items-center justify-center gap-5 text-5xl" aria-hidden="true">{values.map((v, i) => <span key={i}>{["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][v - 1]}</span>)}</div>}
  </div>;
}
