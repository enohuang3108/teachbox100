"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Ball } from "@/components/ladder/Ball";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

const FLY_MS = 520;

/** 開場：先看每個人是哪一顆彈珠，按開始後一顆一顆飛進排隊的管子。lever 帶著管子入口在畫面上的位置（場景擺的） */
export function Roster({
  names,
  loaded,
  lever,
  onLoad,
}: {
  names: string[];
  /** 已經進管子的有幾顆 */
  loaded: number;
  lever: HTMLElement | null;
  /** 又進了幾顆 */
  onLoad: (count: number) => void;
}) {
  const [going, setGoing] = useState(false);
  const [gone, setGone] = useState(loaded);
  const balls = useRef<(HTMLSpanElement | null)[]>([]);
  const button = useRef<HTMLButtonElement>(null);
  const latest = useRef(onLoad);
  latest.current = onLoad;
  const n = names.length;

  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!going || gone >= n) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return latest.current(n - gone);
    const timer = window.setTimeout(
      () => {
        const ball = balls.current[gone];
        const stage = lever?.offsetParent?.getBoundingClientRect();
        if (!ball || !lever || !stage) return latest.current(n - gone);
        const from = ball.getBoundingClientRect();
        const at = (name: string) => parseFloat(lever.style.getPropertyValue(name)) || 0;
        const dx = stage.left + at("--mouth-x") - from.left - from.width / 2;
        const dy = stage.top + at("--mouth-y") - from.top - from.height / 2;
        const size = at("--ball") / ball.offsetWidth || 1;
        // 先拋高一點，再從上面掉進入口
        const fly = ball.animate(
          [
            { translate: "0 0", scale: 1, easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
            { translate: `${dx * 0.85}px ${Math.min(0, dy) - 40}px`, scale: (1 + size) / 2, offset: 0.7, easing: "ease-in" },
            { translate: `${dx}px ${dy}px`, scale: size },
          ],
          { duration: FLY_MS, fill: "forwards" },
        );
        fly.onfinish = () => {
          ball.style.visibility = "hidden";
          latest.current(1);
        };
        setGone(gone + 1);
      },
      gone === loaded && loaded === 0 ? 250 : Math.min(320, 4500 / n),
    );
    return () => window.clearTimeout(timer);
    // loaded 只拿來分辨第一顆，變了不用重算
  }, [going, gone, n, lever]);

  const columns = n > 12 ? 4 : n > 6 ? 3 : n > 3 ? 2 : 1;
  return (
    <div
      role="dialog"
      aria-label="每個人的彈珠"
      className={cn(
        "absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 px-4 pt-6 pb-6 transition-colors duration-500 md:pt-24 [#game-stage:fullscreen_&]:pt-6",
        going ? "pointer-events-none" : "bg-ink/55 animate-in fade-in-0",
      )}
    >
      <ol
        aria-label="彈珠"
        className={cn(
          "grid max-h-full min-h-0 grid-cols-2 gap-3 p-2",
          going ? "overflow-visible" : "overflow-y-auto",
          ["md:grid-cols-1", "md:grid-cols-2", "md:grid-cols-3", "md:grid-cols-4"][columns - 1],
        )}
      >
        {names.map((name, i) => (
          <li key={i} className="relative flex min-w-0 items-center gap-3 px-4 py-2.5 md:min-w-52 md:px-5">
            <span aria-hidden className={cn("absolute inset-0 rounded-2xl bg-card transition-opacity duration-200", i < gone && "opacity-0")} />
            <Ball
              ref={(el) => {
                balls.current[i] = el;
              }}
              player={i}
              className={cn("relative z-10 size-9 md:size-11", i < loaded && "invisible")}
            />
            <span className={cn("text-h2 relative min-w-0 truncate text-ink transition-opacity duration-200 md:max-w-60", i < gone && "opacity-0")}>{name}</span>
          </li>
        ))}
      </ol>
      <Button ref={button} size="lg" disabled={going} className={cn("shrink-0 rounded-full px-10 text-lg font-bold transition-opacity", going && "opacity-0 disabled:opacity-0")} onClick={() => setGoing(true)}>
        開始
      </Button>
    </div>
  );
}
