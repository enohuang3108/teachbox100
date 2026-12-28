"use client";

import { prizeTotal } from "@/lib/ichiban/prizes";
import { useIchibanStore } from "@/lib/ichiban/store";
import { cn } from "@/lib/utils";

/** 整套獎項與每一賞剩幾張，撕票時一直看得到。寬螢幕浮在左上角；窄的是上面一排，不擋攤子與票 */
export function IchibanPrizeList() {
  const prizes = useIchibanStore((state) => state.prizes);
  const drawn = useIchibanStore((state) => state.drawn);

  return (
    <aside
      aria-label="一番賞獎項"
      className="bg-card/95 absolute inset-x-3 top-[calc(env(safe-area-inset-top)+4rem)] z-10 overflow-x-auto rounded-2xl px-4 py-2 shadow-sm md:inset-x-16 md:top-3 xl:top-16 xl:left-3 xl:right-auto xl:max-h-[calc(100%-6rem)] xl:w-64 xl:overflow-y-auto xl:rounded-3xl xl:px-5 xl:pt-5 xl:pb-4"
    >
      <h2 className="font-display text-ink text-2xl font-extrabold max-xl:sr-only">一番賞獎項</h2>
      <p className="text-caption text-ink-soft mt-0.5 tabular-nums max-xl:sr-only">共 {prizeTotal(prizes)} 張</p>
      <ol className="xl:divide-border flex gap-5 xl:mt-2 xl:block xl:divide-y">
        {prizes.map((prize, index) => {
          const remaining = prize.quantity - (drawn[index] ?? 0);
          return (
            // 抽完的獎項整列劃掉、變淡，還留在列表上讓大家知道已經被抽走。
            <li
              key={`${prize.rank}-${index}`}
              className={cn(
                "flex shrink-0 items-center justify-between gap-2 text-sm xl:gap-3 xl:py-3",
                remaining === 0 && "line-through decoration-2 opacity-45",
              )}
            >
              <span className="text-ink-soft shrink-0">{prize.rank}</span>
              <span className="text-ink min-w-0 flex-1 truncate font-bold max-xl:max-w-24">{prize.name}</span>
              <span className="text-ink-soft shrink-0 tabular-nums">
                {remaining} / {prize.quantity}
              </span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
