"use client";

import { useSpots, type Engine } from "@/components/practice/Spots";
import { useInsets } from "@/lib/hooks/useInsets";
import { useBuzzStore } from "@/lib/scoreboard/buzz";
import { activeTeams, useScoreboardStore } from "@/lib/scoreboard/store";
import { cn } from "@/lib/utils";
import { useMemo, useState, type CSSProperties } from "react";
import { scoreboardOpening } from "./opening";
import { BuzzBar, Cards, Scoreboard, Tools, useScoring } from "./Scoreboard";

/**
 * 運動會的草地。設定頁設幾組就插幾面旗；兩隊 PK 開始後鏡頭推近翻頁記分牌，點左右兩半加分。
 * 畫不出 3D 時放平面的計分板。
 */
export function FieldStage({ Engine, started }: { Engine: Engine; started: boolean }) {
  const [frame, insets] = useInsets();
  const [flat, setFlat] = useState(false);
  const { step } = useScoreboardStore();
  const teams = useScoreboardStore(activeTeams);
  const { minus, setMinus, score } = useScoring();
  const { update, follow } = useSpots();
  const buzzing = useBuzzStore((s) => s.enabled);
  const state = useMemo(() => (started ? { count: 0, scores: teams.map((t) => t.score) } : scoreboardOpening(teams.length)), [started, teams]);

  if (started && flat) return <Scoreboard />;
  return (
    <div
      data-flat={flat || undefined}
      className={cn("bg-paper relative isolate h-svh w-full overflow-clip [#game-stage:fullscreen_&]:h-dvh", !started && "max-md:hidden")}
    >
      {!flat && (
        <Engine
          state={state}
          shot={started ? "play" : "setup"}
          insets={insets}
          onFail={() => setFlat(true)}
          onSpots={update}
          spots={
            started
              ? teams.map((t, i) => ({
                  key: `side${i}`,
                  label: `${t.name} ${minus ? "減" : "加"} ${step} 分`,
                  onPress: () => score(t.id),
                  className: cn("cursor-pointer touch-manipulation rounded-2xl focus-visible:ring-ring outline-none focus-visible:ring-4", minus && "outline-danger outline-4 outline-solid"),
                }))
              : undefined
          }
        />
      )}
      <div
        ref={frame}
        data-duel-frame={started || undefined}
        data-buzz={buzzing || undefined}
        className={cn("pointer-events-none absolute", !started && "top-24 right-[calc(var(--setup-w)+2rem)] bottom-32 left-4")}
      >
        {flat && (
          <div className="flex size-full flex-col px-6 pb-8">
            <Cards />
          </div>
        )}
      </div>
      {started && (
        <>
          {/* 隊名寫在記分牌的底座上，跟著鏡頭走 */}
          {teams.map((t, i) => (
            <div key={t.id} ref={follow(`name${i}`)} data-duel-name aria-hidden style={{ "--chars": Math.max(1, t.name.length) } as CSSProperties} className="text-paper pointer-events-none absolute top-0 left-0 flex items-center justify-center font-black">
              <span className="truncate">{t.name}</span>
            </div>
          ))}
          <output className="sr-only">{teams.map((t) => `${t.name} ${t.score} 分`).join("，")}</output>
          <div data-duel-order className="pointer-events-none absolute flex justify-center">
            <BuzzBar />
          </div>
          <Tools minus={minus} onMinus={setMinus} />
        </>
      )}
    </div>
  );
}
