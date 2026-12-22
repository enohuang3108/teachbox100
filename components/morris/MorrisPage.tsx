"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { MorrisStage, type MorrisSceneProps } from "@/components/morris/MorrisStage";
import { SetupPanel } from "@/components/morris/SetupPanel";
import { useMorrisGame } from "@/components/morris/useMorrisGame";
import { usePause } from "@/components/molecules/PlayBar";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { useSound } from "@/lib/hooks/useSound";
import { useMorrisStore } from "@/lib/morris/store";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { useSharedSetup } from "@/lib/share/useSharedSetup";

const pageInfo: PageWithKey = {
  ...pages["quiz-morris"],
  key: "quiz-morris",
};

/**
 * 圈叉搶答的頁面。3D 由路由傳進來：正式頁是自己的引擎（components/morris-lite/，canvas 是伺服器 HTML 就有的畫布），
 * 開發用的 /three/morris 是 three.js 版（MorrisScene），匯出場景檔與比對畫面用
 */
export function MorrisPage({ Scene, canvas }: { Scene: ComponentType<MorrisSceneProps>; canvas?: (started: boolean) => ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const pause = usePause();

  const { bankId, cap, names, sound, setSound } = useMorrisStore();
  const saved = useSelectedBank(bankId);
  useSharedSetup("quiz-morris", (setup) => {
    useMorrisStore.setState({
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      names: setup.names,
    });
    setSetupOpen(true);
  });

  // 設定卡上現在的題庫；round 是這一局開始時的那一份。
  // 每次 render 都 filter 會變成新陣列，遊戲會當成換了題庫而重開，所以 bank 包在 useMemo 裡
  const draft = useMemo(
    () => ({ bankId, bank: saved ? activeQuestions(saved) : DEFAULT_QUESTIONS, cap }),
    [bankId, saved, cap],
  );
  const [round, setRound] = useState(draft);
  // 比內容：改了又改回來就不用重開。隊名、注音、音效不在裡面，隨時改都能接著玩
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(round), [draft, round]);

  const game = useMorrisGame(round.bank, round.cap, setupOpen || pause.frozen);
  useGameSounds(game.state, sound);
  const over = game.state.phase === "over";

  const begin = () => {
    setRound(draft);
    game.restart();
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；題庫與難度改回這一局用的 */
  const resume = () => {
    useMorrisStore.setState({ bankId: round.bankId, cap: round.cap });
    setSetupOpen(false);
  };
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
      note="改了題庫或難度，要重新開始"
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
          onFinish: over ? undefined : game.endAsDraw,
          phoneRow: true,
        },
      }}
    >
      {canvas?.(started)}
      {hydrated && (
        <MorrisStage
          Scene={Scene}
          game={game}
          started={started}
          names={names}
          sound={sound}
          onSettings={() => setSetupOpen(true)}
        />
      )}
    </PageTemplate>
  );
}

function useGameSounds(
  state: ReturnType<typeof useMorrisGame>["state"],
  enabled: boolean,
) {
  const {
    playCorrectSound,
    playWrongSound,
    playAddSound,
    playCountdownTick,
    playGoSound,
  } = useSound();
  const previousCountdown = useRef<number | null>(null);
  const previousBoard = useRef(state.board);
  const previousFeedback = useRef({
    red: state.lanes.red.feedback,
    blue: state.lanes.blue.feedback,
  });
  const redFeedback = state.lanes.red.feedback;
  const blueFeedback = state.lanes.blue.feedback;

  useEffect(() => {
    const previous = previousCountdown.current;
    previousCountdown.current = state.countdown;
    if (!enabled || previous === state.countdown) return;
    if (state.countdown !== null) playCountdownTick();
    else if (previous === 1 && state.phase === "quiz") playGoSound();
  }, [enabled, state.countdown, state.phase, playCountdownTick, playGoSound]);

  useEffect(() => {
    if (enabled && redFeedback && redFeedback !== previousFeedback.current.red) {
      if (redFeedback.correct) playCorrectSound();
      else playWrongSound();
    }
    if (enabled && blueFeedback && blueFeedback !== previousFeedback.current.blue) {
      if (blueFeedback.correct) playCorrectSound();
      else playWrongSound();
    }
    previousFeedback.current = { red: redFeedback, blue: blueFeedback };
  }, [
    enabled,
    redFeedback,
    blueFeedback,
    playCorrectSound,
    playWrongSound,
  ]);

  useEffect(() => {
    const changed = previousBoard.current !== state.board;
    previousBoard.current = state.board;
    if (enabled && changed && state.board.some(Boolean)) playAddSound();
  }, [enabled, state.board, playAddSound]);
}
