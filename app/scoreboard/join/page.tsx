"use client";

import { STAGE_COLORS } from "@/components/home/stage";
import { ConnectionNote, JoinGate } from "@/components/organisms/JoinGate";
import { joinAsPlayer, myRank, sendBuzz, useBuzzStore, warmSignaling } from "@/lib/scoreboard/buzz";

const RANK_LABEL = ["", "第一個", "第二個", "第三個"];

export default function JoinPage() {
  return (
    <JoinGate title="加入搶答" image="/images/covers/cutout/scoreboard.webp" warm={warmSignaling} onJoin={joinAsPlayer}>
      {(name, code) => <Buzzer name={name} code={code} />}
    </JoinGate>
  );
}

function Buzzer({ name, code }: { name: string; code: string }) {
  const { open, order, connected, relay } = useBuzzStore();
  const rank = myRank(order);

  return (
    <main data-beige className="min-h-dvh" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-6 p-6">
        <div className="flex items-baseline justify-between">
          <span className="text-ink flex items-center gap-2 text-xl font-bold">
            {/* 綠點＝連著，灰點＝掉了。學生一眼看得出按下去有沒有用 */}
            <span
              className={`size-2.5 rounded-full transition-colors duration-200 ease-out ${
                connected ? "bg-success" : "bg-ink/25"
              }`}
            />
            {name}
          </span>
          <span className="text-ink-soft text-sm tracking-[0.2em]">{code}</span>
        </div>

        {/* 按鈴：整個下半螢幕都是靶，手機單手也點得到 */}
        <button
          type="button"
          onClick={sendBuzz}
          // 還沒開放也能按：老師名單上會亮舉手，先確認按下去有用
          disabled={!connected || rank > 0}
          className="bg-brand-yellow text-ink flex-1 rounded-3xl text-5xl font-bold shadow-sm transition-[transform,opacity,background-color] supports-[-webkit-touch-callout:none]:transition-[transform,background-color] duration-150 ease-out active:scale-[0.97] disabled:opacity-40"
        >
          {rank > 0 ? (RANK_LABEL[rank] ?? `第 ${rank} 個`) : "搶答"}
        </button>

        {connected ? (
          <p className="text-ink-soft text-center text-base leading-[1.75]">
            {rank > 0
              ? "已經按到了，等老師開下一題"
              : open
                ? "現在可以按"
                : /* 剛加入還沒出題：先確認「你進來了」，再交代不要關掉頁面。
                     只講「等老師開放搶答」的話，學生分不出是自己沒連上還是老師還沒開始。 */
                  "已經加入了，等老師出題。可以先按按看，老師那邊會看到你舉手"}
          </p>
        ) : (
          <ConnectionNote relay={relay} code={code} />
        )}
      </div>
    </main>
  );
}
