"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Ball } from "@/components/ladder/Ball";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

/** 全部到底後蓋在畫面前：名字與結果一行一行跳出來。點一行看那個人的路線 */
export function ResultList({
  rows,
  onRow,
  onPick,
  onClose,
}: {
  rows: { name: string; result: string }[];
  /** 又跳出一行；last 是最後一行 */
  onRow: (last: boolean) => void;
  onPick: (player: number) => void;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const latest = useRef({ onRow, onClose });
  latest.current = { onRow, onClose };
  const n = rows.length;

  useEffect(() => {
    if (shown >= n) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 人少慢慢來，人多也在七秒內全部出來
    const timer = window.setTimeout(
      () => {
        setShown(still ? n : shown + 1);
        latest.current.onRow(still || shown + 1 === n);
      },
      shown === 0 ? 300 : Math.min(650, 7000 / n),
    );
    return () => window.clearTimeout(timer);
  }, [shown, n]);
  useEffect(() => {
    if (shown) list.current?.children[shown - 1]?.scrollIntoView({ block: "nearest" });
  }, [shown]);
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latest.current.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const columns = n > 14 ? 3 : n > 7 ? 2 : 1;
  return (
    <div
      role="dialog"
      aria-label="全部結果"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-ink/55 px-4 pt-6 pb-6 animate-in fade-in-0 duration-200 md:pt-24 [#game-stage:fullscreen_&]:pt-6"
    >
      <ol
        ref={list}
        aria-label="結果"
        className={cn("grid max-h-full min-h-0 w-full gap-3 overflow-x-hidden overflow-y-auto p-2 md:grid-flow-col [@media(min-width:48rem)_and_(min-height:44rem)]:overflow-visible", columns === 1 ? "max-w-2xl" : columns === 2 ? "max-w-5xl" : "max-w-7xl")}
        style={{ gridTemplateRows: `repeat(var(--rows), auto)`, "--rows": Math.ceil(n / columns) } as React.CSSProperties}
      >
        {rows.map(({ name, result }, i) => (
          // 還沒跳出來的先佔好位子，前面的才不會一直往上推
          <li key={i} className={cn("min-w-0", i >= shown && "invisible")}>
            {i < shown && (
              <button
                type="button"
                aria-label={`看 ${name} 的路線`}
                onClick={() => onPick(i)}
                className="ladder-row flex w-full items-center gap-3 rounded-2xl bg-card px-5 py-2.5 text-left text-ink transition-[background-color,transform] duration-press ease-out hover:bg-accent active:scale-[0.97]"
              >
                <Line name={name} result={result} player={i} big={columns === 1} />
              </button>
            )}
            {i >= shown && (
              <span aria-hidden className="flex items-center gap-3 px-5 py-2.5">
                <Line name={name} result={result} player={i} big={columns === 1} />
              </span>
            )}
          </li>
        ))}
      </ol>
      <Button ref={close} variant="outline" size="lg" className="shrink-0 rounded-full px-8 font-bold" onClick={onClose}>
        看路線
      </Button>
    </div>
  );
}

function Line({ name, result, player, big }: { name: string; result: string; player: number; big: boolean }) {
  return (
    <>
      <Ball player={player} className="size-7" />
      <span className={cn("min-w-0 flex-1 truncate", big ? "text-h1" : "text-h2")}>{name}</span>
      <span className={cn("min-w-0 flex-1 truncate text-right", big ? "text-h1" : "text-h2")}>{result}</span>
    </>
  );
}
