"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { CannonStage } from "@/components/cannon/CannonStage";
import { LiteCanvas } from "@/components/cannon-lite/LiteCanvas";
import { SetupPanel } from "@/components/cannon/SetupPanel";
import { useCannonGame, type Round } from "@/components/cannon/useCannonGame";
import { usePause } from "@/components/molecules/PlayBar";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { useSound } from "@/lib/hooks/useSound";
import type { Shot } from "@/lib/cannon/game";
import { useCannonStore } from "@/lib/cannon/store";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { useSharedSetup } from "@/lib/share/useSharedSetup";

const pageInfo: PageWithKey = {
  ...pages["quiz-cannon"],
  key: "quiz-cannon",
};

/** 城堡戰的頁面。lite：3D 改用自己的引擎（components/cannon-lite/，實驗中，只掛在 /quiz/cannon-lite） */
export function CannonPage({ lite = false }: { lite?: boolean }) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const pause = usePause();

  const { bankId, cap, durability, names, sound, setSound } = useCannonStore();
  const saved = useSelectedBank(bankId);
  useSharedSetup("quiz-cannon", (setup) => {
    useCannonStore.setState({
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      durability: setup.durability,
      names: setup.names,
    });
    setSetupOpen(true);
  });

  // 設定卡上現在的題庫與規則；round 是這一局開始時的那一份
  const draft = useMemo<Round>(
    () => ({ bankId, bank: saved ? activeQuestions(saved) : DEFAULT_QUESTIONS, cap, durability }),
    [bankId, saved, cap, durability],
  );
  const [round, setRound] = useState(draft);
  // 比內容：改了又改回來就不用重開。隊名、注音、音效不在裡面，隨時改都能接著玩
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(round), [draft, round]);
  const game = useCannonGame(round, setupOpen || pause.frozen);
  const landSound = useGameSounds(game.state, sound);

  const begin = () => {
    setRound({ ...draft });
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；題庫與規則改回這一局用的 */
  const resume = () => {
    useCannonStore.setState({ bankId: round.bankId, cap: round.cap, durability: round.durability });
    setSetupOpen(false);
  };
  const over = game.state.phase === "over";
  const panel = !started || over ? (
    <SetupPanel
      playing={started}
      startLabel="開始比賽"
      onStart={begin}
      cancel={over ? { label: "回到結果", onClick: resume } : undefined}
    />
  ) : changed ? (
    <SetupPanel
      playing
      startLabel="重新開始"
      onStart={begin}
      cancel={{ label: "不改了，繼續", onClick: resume }}
      note="改了題庫或規則，要重新開始"
    />
  ) : (
    <SetupPanel playing startLabel="繼續比賽" onStart={resume} note="比賽暫停中" />
  );

  const exit = () => {
    game.restart();
    setStarted(false);
    setSetupOpen(true);
  };

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open: hydrated && setupOpen,
        started,
        panel,
        onClose: resume,
        play: {
          pause,
          onSettings: () => setSetupOpen(true),
          sound,
          onSound: setSound,
          onRestart: game.restart,
          onExit: exit,
          onFinish: game.state.phase === "quiz" ? game.end : undefined,
          phoneRow: true,
        },
      }}
    >
      {lite && <LiteCanvas started={started} />}
      {hydrated && (
        <CannonStage
          lite={lite}
          game={game}
          started={started}
          names={names}
          sound={sound}
          onLanded={landSound}
          onSettings={() => setSetupOpen(true)}
        />
      )}
      {/* 舞台要等 hydrate 才畫，筆刷不能等：伺服器 HTML 就要蓋著，從首頁換過來才接得上；手機設定頁沒有舞台就不蓋 */}
      {/* 自己的引擎 0.5 秒內就畫好，不用筆刷遮 */}
    </PageTemplate>
  );
}

function useGameSounds(
  state: ReturnType<typeof useCannonGame>["state"],
  enabled: boolean,
) {
  const { playCorrectSound, playWrongSound, playCannonSound, playPowerCast, playPowerBoom, stopPowerCast, playCastleHit, playCastleCollapse, playCountdownTick, playGoSound } =
    useSound();
  const previousCountdown = useRef<number | null>(null);
  const redFeedback = state.lanes.red.feedback;
  const blueFeedback = state.lanes.blue.feedback;
  const previousFeedback = useRef({ red: redFeedback, blue: blueFeedback });
  const shots = state.shots.length;
  const previousShots = useRef(shots);
  const lastShot = state.shots.at(-1);

  useEffect(() => {
    const previous = previousCountdown.current;
    previousCountdown.current = state.countdown;
    if (!enabled || previous === state.countdown) return;
    if (state.countdown !== null) playCountdownTick();
    else if (previous === 1 && state.phase === "quiz") playGoSound();
  }, [enabled, state.countdown, state.phase, playCountdownTick, playGoSound]);

  useEffect(() => {
    for (const [feedback, previous] of [
      [redFeedback, previousFeedback.current.red],
      [blueFeedback, previousFeedback.current.blue],
    ] as const) {
      if (enabled && feedback && feedback !== previous) {
        if (feedback.correct) playCorrectSound();
        else playWrongSound();
      }
    }
    previousFeedback.current = { red: redFeedback, blue: blueFeedback };
  }, [enabled, redFeedback, blueFeedback, playCorrectSound, playWrongSound]);

  // 沒有 3D 時場景每次都把全部砲彈重報一遍，記住打到過的才不會重播
  const landed = useRef(new WeakSet<Shot>());
  // 開砲：強化彈另外一聲；重開時砲彈數歸零不響，還沒命中的強化彈也收掉
  useEffect(() => {
    const more = shots > previousShots.current;
    const fewer = shots < previousShots.current;
    previousShots.current = shots;
    if (!enabled || fewer) stopPowerCast();
    // 減少動態或沒有 3D 時，強化彈在這之前就回報命中了，只播爆炸
    if (!enabled || !more || !lastShot) return;
    if (!lastShot.power) playCannonSound();
    else if (!landed.current.has(lastShot)) playPowerCast(lastShot.power);
  }, [enabled, shots, lastShot, playCannonSound, playPowerCast, stopPowerCast]);

  return (shot: Shot) => {
    if (landed.current.has(shot)) return;
    landed.current.add(shot);
    if (!enabled) return;
    if (shot.power) playPowerBoom();
    else playCastleHit();
    if (shot.final) playCastleCollapse();
  };
}
