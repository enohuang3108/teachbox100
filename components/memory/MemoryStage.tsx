"use client";

import { effectiveFaces, type Card, type PairGroup } from "@/lib/memory/game";
import { fullscreenColumnsFor } from "@/lib/memory/layout";
import { cn } from "@/lib/utils";
import { useEffect, useMemo, useRef, useState } from "react";
import { MemoryCard } from "./MemoryCard";
import { MemoryVictory } from "./MemoryVictory";
import type { useMemoryGame } from "./useMemoryGame";

/** 牌與牌的間距（px），排欄數與算牌寬都用它 */
const GAP = 14;
/** 設定頁示範：一對翻開停多久、蓋回去後隔多久翻下一對 */
const DEMO_UP_MS = 1400;
const DEMO_GAP_MS = 700;

/**
 * 翻翻配對的桌面：整面鋪滿，牌排在中間那一塊（frame）裡、挑讓牌最大的欄數。
 * 設定頁是同一張桌子：用正在編的牌組排出來，一對一對翻給老師看，按開始就換成洗好的真盤面。
 */
export function MemoryStage({
  game,
  started,
  deck,
  back,
  sound,
  onSettings,
}: {
  game: ReturnType<typeof useMemoryGame>;
  started: boolean;
  /** 設定卡上正在編的牌組（設定頁示範用） */
  deck: PairGroup[];
  back: string;
  sound: boolean;
  onSettings: () => void;
}) {
  const demo = useMemo(() => demoCards(deck), [deck]);
  const demoUp = useDemoFlips(demo, !started);
  const cards = started ? game.cards : demo;
  const [frame, size] = useSize();
  const cols = size ? fullscreenColumnsFor(cards.length, size.w + GAP, size.h + GAP) : 1;
  const rows = Math.ceil(cards.length / cols);
  const lastRow = (rows - 1) * cols;
  const renderCard = (card: Card) => {
    if (!started) {
      return (
        <MemoryCard
          face={card.face}
          back={back}
          faceUp={demoUp.has(card.groupId)}
          matched={false}
          disabled
          onSelect={() => {}}
        />
      );
    }
    const matched = game.matched.has(card.groupId);
    return (
      <MemoryCard
        face={card.face}
        back={back}
        faceUp={game.previewing || matched || game.faceUp.includes(card.id)}
        matched={matched}
        disabled={game.previewing || matched || game.faceUp.length === 2}
        onSelect={() => game.select(card)}
      />
    );
  };
  // 牌寬：寬、高各算一個上限取小的，牌維持 3:4。取整數，有小數時最右欄的圓角會被切掉一點
  const cardW = size
    ? Math.floor(Math.min((size.w - (cols - 1) * GAP) / cols, ((size.h - (rows - 1) * GAP) / rows) * 0.75))
    : 0;

  return (
    <div
      data-memory-table
      // 手機的設定頁只有設定卡，桌面先藏著
      className={cn(
        "bg-secondary relative h-svh w-full overflow-clip md:min-h-[32rem] [#game-stage:fullscreen_&]:h-dvh",
        !started && "max-md:hidden",
      )}
    >
      {/* 牌排在這一塊：遊玩時讓出圓鈕（桌機在兩側、手機在上方）；設定頁扣掉頂列、設定卡與左下標題 */}
      <div
        ref={frame}
        className={cn(
          "absolute inset-3 transition-[inset] duration-(--duration-slow) ease-out md:inset-6",
          started
            ? "top-[calc(env(safe-area-inset-top)+4rem)] md:inset-x-16 md:top-6"
            : "md:top-28 md:right-[calc(var(--setup-w)+4rem)] md:bottom-52 md:left-16",
        )}
      >
        {/* 明訂每排幾張：靠 flex 換行的話，寬度差不到 1px 就會把一張擠到下一排、整盤超出畫面。
            一張佔兩格，沒滿的最後一排才能往右移半張置中 */}
        <div
          className="grid h-full content-center justify-center"
          style={{
            rowGap: GAP,
            gridTemplateColumns: `repeat(${cols * 2}, ${(cardW + GAP) / 2}px)`,
          }}
        >
          {cards.map((card, i) => (
            <div
              key={card.id}
              className="flex"
              style={{
                paddingInline: GAP / 2,
                gridColumn: `${i === lastRow ? cols * rows - cards.length + 1 : "auto"} / span 2`,
              }}
            >
              {renderCard(card)}
            </div>
          ))}
        </div>
      </div>

      {started && game.done && (
        <div className="@container absolute inset-0">
          <MemoryVictory sound={sound} onRestart={game.start} onSettings={onSettings} />
        </div>
      )}
    </div>
  );
}

/** 示範盤：填好的組別照順序交錯擺（不洗牌，改一個字畫面不會整盤跳）；一組都沒填好就擺八張蓋著的 */
function demoCards(deck: PairGroup[]): Card[] {
  const groups = deck.filter((g) => effectiveFaces(g).every((f) => f.trim()));
  if (groups.length === 0)
    return Array.from({ length: 8 }, (_, i) => ({ id: `blank-${i}`, groupId: `blank-${i}`, face: "" }));
  const firsts = groups.map((g) => ({ id: `${g.id}-0`, groupId: g.id, face: effectiveFaces(g)[0] }));
  const seconds = groups.map((g) => ({ id: `${g.id}-1`, groupId: g.id, face: effectiveFaces(g)[1] }));
  // 第二張往後錯一位，配對的兩張不會挨在一起
  return [...firsts, ...seconds.slice(1), seconds[0]];
}

/** 設定頁輪流翻開一對；減少動態時整盤翻開不動，牌面一樣看得到 */
function useDemoFlips(cards: Card[], on: boolean) {
  const [up, setUp] = useState<ReadonlySet<string>>(new Set());
  const ids = useMemo(() => [...new Set(cards.filter((c) => c.face).map((c) => c.groupId))], [cards]);
  const key = ids.join("|");
  useEffect(() => {
    if (!on || ids.length === 0) return setUp(new Set());
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setUp(new Set(ids));
    let i = 0;
    let timer = 0;
    const flip = () => {
      setUp(new Set([ids[i++ % ids.length]]));
      timer = window.setTimeout(() => {
        setUp(new Set());
        timer = window.setTimeout(flip, DEMO_GAP_MS);
      }, DEMO_UP_MS);
    };
    timer = window.setTimeout(flip, DEMO_GAP_MS);
    return () => window.clearTimeout(timer);
    // ids 用 key 比內容
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, key]);
  return up;
}

/** 量 frame 的內容寬高，排欄數用 */
function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize({ w: element.clientWidth, h: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}
