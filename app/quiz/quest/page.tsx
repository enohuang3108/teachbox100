"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { QuestStage } from "@/components/quest/QuestStage";
import { SetupPanel } from "@/components/quest/SetupPanel";
import { useQuestGame } from "@/components/quest/useQuestGame";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
import { useSound } from "@/lib/hooks/useSound";
import { useQuestStore } from "@/lib/quest/store";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { useSharedSetup } from "@/lib/share/useSharedSetup";

const pageInfo: PageWithKey = {
  ...pages["quiz-quest"],
  key: "quiz-quest",
};

export default function QuestPage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);

  const { bankId, cap, mode, monsters, hearts, names, sound, setSound } = useQuestStore();
  const saved = useSelectedBank(bankId);
  useSharedSetup("quiz-quest", (setup) => {
    useQuestStore.setState({
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      mode: setup.mode,
      monsters: setup.monsters,
      hearts: setup.hearts,
      names: setup.names,
    });
    setSetupOpen(true);
  });

  // 設定卡上現在的題庫與規則；round 是這一局開始時的那一份。
  // 每次 render 都 filter 會變成新陣列，遊戲會當成換了題庫而重開，所以 bank 包在 useMemo 裡
  const draft = useMemo(
    () => ({ bankId, bank: saved ? activeQuestions(saved) : DEFAULT_QUESTIONS, cap, mode, monsters, hearts }),
    [bankId, saved, cap, mode, monsters, hearts],
  );
  const [round, setRound] = useState(draft);
  // 比內容：改了又改回來就不用重開。隊名、注音、音效不在裡面，隨時改都能接著玩
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(round), [draft, round]);
  const game = useQuestGame(round.bank, round.cap, round, setupOpen);
  useGameSounds(game.state, sound);

  const begin = () => {
    setRound(draft);
    game.restart();
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；題庫與規則改回這一局用的 */
  const resume = () => {
    const { bankId, cap, mode, monsters, hearts } = round;
    useQuestStore.setState({ bankId, cap, mode, monsters, hearts });
    setSetupOpen(false);
  };
  const over = game.state.phase === "over";
  const startLabel = mode === "coop" ? "開始闖關" : "開始比賽";
  const panel = !started || over ? (
    <SetupPanel
      playing={started}
      startLabel={startLabel}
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
    <SetupPanel playing startLabel={mode === "coop" ? "繼續闖關" : "繼續比賽"} onStart={resume} note="怪物停著等" />
  );

  const actions = (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <Tip label="重新開始">
        <RefreshCWIcon
          className={ACTION_BTN}
          size={20}
          aria-label="重新開始"
          onClick={game.restart}
        />
      </Tip>
      <SettingsButton onClick={() => setSetupOpen(true)} />
      <SoundToggleButton on={sound} onToggle={setSound} />
      <Tip label="全螢幕">
        <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
      </Tip>
    </TooltipProvider>
  );

  return (
    <PageTemplate
      page={pageInfo}
      actions={actions}
      setup={{ open: hydrated && setupOpen, started, panel, onClose: resume }}
    >
      {hydrated && (
        <QuestStage
          game={game}
          started={started}
          // 還沒開始時，場景跟著設定卡上的模式與怪物數變
          preview={{ mode, monsters }}
          names={names}
          sound={sound}
          onSettings={() => setSetupOpen(true)}
        />
      )}
    </PageTemplate>
  );
}

function useGameSounds(
  state: ReturnType<typeof useQuestGame>["state"],
  enabled: boolean,
) {
  const { playCorrectSound, playWrongSound, playAddSound, playCountdownTick, playGoSound } = useSound();
  const previousCountdown = useRef<number | null>(null);
  const redFeedback = state.lanes.red.feedback;
  const blueFeedback = state.lanes.blue.feedback;
  const previousFeedback = useRef({ red: redFeedback, blue: blueFeedback });
  const kills = state.foes.red.index + state.foes.blue.index;
  const previousKills = useRef(kills);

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

  // 打倒一隻怪物多一聲；重開時打倒數歸零不響
  useEffect(() => {
    const more = kills > previousKills.current;
    previousKills.current = kills;
    if (enabled && more) playAddSound();
  }, [enabled, kills, playAddSound]);
}
