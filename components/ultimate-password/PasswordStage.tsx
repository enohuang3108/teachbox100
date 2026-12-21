"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import type { Insets } from "@/lib/hooks/useInsets";
import { cn } from "@/lib/utils";

type Engine = ReturnType<typeof import("./engine").createPasswordEngine>;
const loadEngine = () => import("./engine");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname.startsWith("/ultimate-password")) void loadEngine();

/** 石台上看得到的一切：範圍、選到哪個洞、破解或爆炸 */
export interface StoneBoard {
  /** 老師設定的範圍，一個數字一個洞 */
  low: number;
  high: number;
  /** 密碼還可能在的範圍，裡面的洞淡淡發光；外面的洞照樣能放 */
  rangeLow: number;
  rangeHigh: number;
  /** 選到的洞；picking 時石頭浮在它上面 */
  guess: number | null;
  picking: boolean;
  /** 放過石頭的洞（猜錯的） */
  stones: number[];
  /** 破解：石頭放進這個洞，刻紋亮起、立石點陣 */
  solved: number | null;
  /** 時間到：只剩密碼那個洞 */
  lost: number | null;
}

/**
 * 3D 石台＋每個洞一顆透明按鈕（引擎每幀擺到洞上）。沒有 WebGL 時換成一排排數字按鈕。
 * 點一下選洞、石頭浮在上面；再點同一個洞（或 onConfirm 的按鈕）才放進去。洞太密時第一下只拉近。
 */
export function PasswordStage({
  view,
  board,
  insets,
  onPick,
  onConfirm,
  className,
}: {
  view: "tour" | "game";
  board: StoneBoard;
  insets: Insets;
  onPick?: (n: number) => void;
  onConfirm?: () => void;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [flat, setFlat] = useState(false);
  const latest = useRef({ insets, board, view });
  latest.current = { insets, board, view };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let alive = true, observer: ResizeObserver | undefined;
    const fail = () => { if (alive) setFlat(true); revealStage(element); };
    loadEngine().then(({ createPasswordEngine }) => {
      if (!alive) return;
      const instance = createPasswordEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: fail,
      });
      engine.current = instance;
      instance.setButtons(buttons);
      instance.setBoard(latest.current.board);
      instance.show(latest.current.view);
      const fit = () => instance.resize(element.clientWidth, element.clientHeight, latest.current.insets);
      fit();
      observer = new ResizeObserver(fit);
      observer.observe(element);
      revealStage(element);
    }).catch(fail);
    return () => {
      alive = false;
      observer?.disconnect();
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);
  useEffect(() => engine.current?.setBoard(board), [board]);
  useEffect(() => engine.current?.show(view), [view]);

  const { low, high, guess, picking, stones } = board;
  const numbers = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const press = (n: number) => {
    if (!picking) return;
    if (n === guess) onConfirm?.();
    else onPick?.(n);
  };
  const keys = (event: KeyboardEvent) => {
    if (!picking) return;
    // 洞排成正方形：左右換一個，上下換一排
    const cols = Math.ceil(Math.sqrt(high - low + 1));
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols, Home: 1, End: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    // 已經放了石頭的洞跳過
    // 還沒選洞時，往後從最小的洞開始、往前從最大的開始
    let n = event.key === "Home" ? low : event.key === "End" ? high : (guess ?? (step > 0 ? low - 1 : high + 1)) + step;
    while (free(n) === false && n >= low && n <= high) n += step;
    if (n < low || n > high) return;
    onPick?.(n);
    buttons.current[n - low]?.focus({ preventScroll: true });
  };
  // 破解時洞上不寫數字；爆炸時只留密碼那個洞
  const open = (n: number) => board.lost !== null ? n === board.lost : board.solved === null;
  const free = (n: number) => !stones.includes(n);
  // 鍵盤只停在一個洞上，方向鍵換洞
  const stop = guess ?? low;

  return (
    <div className={cn("absolute inset-0", className)}>
      <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full", flat && "hidden")} />
      {view === "game" && !flat && (
        <div role="group" aria-label="石台上的洞" className="pointer-events-none absolute inset-0" onKeyDown={keys}>
          {numbers.map((n, i) => (
            <button
              key={n}
              ref={(element) => { buttons.current[i] = element; }}
              type="button"
              // 還沒輪到放石頭也照樣顯示數字，只是按不了
              hidden={!open(n)}
              disabled={!picking || !free(n)}
              tabIndex={n === stop ? 0 : -1}
              aria-label={free(n) ? `${n} 號洞` : `${n} 號洞，已經放了石頭`}
              aria-pressed={picking && n === guess}
              data-hole={n}
              data-stone={free(n) ? undefined : ""}
              onClick={() => press(n)}
              // 有石頭蓋住的洞不寫數字
              className="text-paper/90 data-[stone]:text-transparent aria-pressed:text-transparent pointer-events-auto absolute top-0 left-0 grid place-items-center rounded-md leading-none font-bold tabular-nums outline-offset-2 enabled:hover:bg-paper/15 focus-visible:outline-4 focus-visible:outline-ink"
            >
              {n}
            </button>
          ))}
        </div>
      )}
      {flat && view === "game" && (
        <div role="group" aria-label="石台上的洞" className="absolute inset-0 overflow-auto p-4 pt-24" onKeyDown={keys}>
          <div className="mx-auto grid max-w-3xl grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2">
            {numbers.filter(open).map((n) => (
              <button
                key={n}
                ref={(element) => { buttons.current[n - low] = element; }}
                type="button"
                disabled={!picking || !free(n)}
                tabIndex={n === stop ? 0 : -1}
                aria-label={`${n} 號洞`}
                aria-pressed={n === guess}
                data-hole={n}
                onClick={() => (n === guess ? onConfirm?.() : onPick?.(n))}
                className="bg-ink-soft text-paper disabled:opacity-40 aria-pressed:bg-primary aria-pressed:text-primary-foreground grid aspect-square place-items-center rounded-full font-bold tabular-nums"
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
