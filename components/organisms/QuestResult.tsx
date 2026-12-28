"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Button } from "@/components/atoms/shadcn/button";
import { AnswerReview } from "@/components/organisms/AnswerReview";
import { StageConfetti } from "@/components/organisms/StageConfetti";
import { BRAND } from "@/lib/design-tokens";
import { originOf, paperBurst, paperCannons } from "@/lib/helpers/confetti-effects";
import { useSound } from "@/lib/hooks/useSound";
import { REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";

/** 紙膠帶貼上的那一刻；紙屑、音效都對著它 */
const HIT_MS = 300;

type Side = "red" | "blue";
/** 分隊對戰是獲勝隊或平手；全班一起或一個人闖關是過關或失敗 */
export type Result = Side | "draw" | "win" | "lose";

const TEAM_BG: Record<Side, string> = { red: "bg-brand-red", blue: "bg-brand-blue" };
const TEAM_EDGE: Record<Side, "left" | "right"> = { red: "left", blue: "right" };
const TEAM_CONFETTI: Record<Side, string[]> = {
  red: [BRAND.red, BRAND.red, BRAND.paperWarm, BRAND.yellow],
  blue: [BRAND.blue, BRAND.blue, BRAND.paperWarm, BRAND.yellow],
};
const ALL_CONFETTI = [BRAND.red, BRAND.blue, BRAND.yellow, BRAND.green, BRAND.paperWarm];

/** 比賽：獲勝隊的紙膠帶與那一側的紙屑；合作：過關兩側一起噴，失敗只貼膠帶與一句鼓勵 */
export function QuestResult({
  unit,
  result,
  nameOf,
  sound,
  onRestart,
  restartLabel = "再玩一次",
  onSettings,
}: {
  /** 哪個單元的題目，給「檢討題目」 */
  unit: string;
  result: Result;
  nameOf: (side: Side) => string;
  sound: boolean;
  onRestart: () => void;
  /** 打怪闖關輸了是從這一關再挑戰，不是整局重來 */
  restartLabel?: string;
  onSettings: () => void;
}) {
  const tape = useRef<HTMLParagraphElement>(null);
  const { playVictorySound } = useSound();
  const team = result === "red" || result === "blue" ? result : null;
  const celebrate = team !== null || result === "win";

  useEffect(() => {
    if (!sound || !celebrate) return;
    const t = setTimeout(playVictorySound, HIT_MS);
    return () => clearTimeout(t);
    // 只在這次揭曉排一次，音量變動不重播
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title = team
    ? `${nameOf(team)} 獲勝！`
    : result === "win"
      ? "闖關成功！"
      : result === "lose"
        ? "闖關失敗"
        : "平手";
  const note = result === "lose" ? "差一點點，再挑戰一次！" : result === "draw" ? "兩隊打得一樣好！" : null;

  return (
    <div className="absolute inset-0" style={{ "--hit": `${HIT_MS}ms` } as CSSProperties}>
      {celebrate && (
        <StageConfetti
          onReady={(fire) => {
            const colors = team ? TEAM_CONFETTI[team] : ALL_CONFETTI;
            const timers: ReturnType<typeof setTimeout>[] = [
              setTimeout(() => paperBurst(fire, originOf(tape.current), 240, 200, colors), HIT_MS),
              setTimeout(
                () =>
                  timers.push(
                    paperCannons(fire, 1400, {
                      colors,
                      sides: team ? [TEAM_EDGE[team]] : ["left", "right"],
                    }),
                  ),
                HIT_MS + 300,
              ),
            ];
            return () => timers.forEach(clearTimeout);
          }}
        />
      )}
      <div aria-hidden className="morris-win-fade absolute inset-0 bg-paper/70" />

      <div className="absolute inset-0 grid place-items-center p-[4cqw]">
        <div className="flex flex-col items-center">
          <p
            ref={tape}
            data-quest-result={result}
            className={cn(
              "victory-tape px-[4cqw] py-[1cqw] font-display text-[clamp(2rem,6cqw,5.5rem)] leading-tight font-extrabold",
              team ? cn(TEAM_BG[team], "text-paper") : result === "win" ? "bg-brand-yellow text-ink" : "bg-card text-ink",
            )}
          >
            {title}
          </p>
          {note && (
            <p className="victory-late mt-[1.5cqw] text-[clamp(1.1rem,2cqw,2rem)] font-bold text-ink">{note}</p>
          )}
          <div className="victory-late mt-[2cqw] flex flex-wrap justify-center gap-[1cqw]">
            <Button size="lg" className={REPLAY_BTN} onClick={onRestart}>
              {restartLabel}
            </Button>
            <AnswerReview unit={unit} />
            <Button size="lg" variant="outline" className={REPLAY_BTN} onClick={onSettings}>
              設定
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
