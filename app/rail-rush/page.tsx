"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { Dialog, DialogContent } from "@/components/atoms/shadcn/dialog";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { QuizCard } from "@/components/rail-rush/QuizCard";
import { RailStage } from "@/components/rail-rush/RailStage";
import { SetupPanel } from "@/components/rail-rush/SetupPanel";
import { useRailGame } from "@/components/rail-rush/useRailGame";
import { IMPACT_MS } from "@/components/rail-rush/view";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
import { useSound } from "@/lib/hooks/useSound";
import { drawFromDeck, type QuestionDeck } from "@/lib/questions/deck";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { obstacleAt, type Cell, type Obstacle } from "@/lib/rail-rush/game";
import { useRailStore } from "@/lib/rail-rush/store";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { playableOf } from "@/lib/territory/rules";

const pageInfo: PageWithKey = { ...pages["rail-rush"], key: "rail-rush" };

export default function RailRushPage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [entered, setEntered] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);

  // 老師在設定時就先抓 3D 場景，按開始時不用再等下載
  useEffect(() => {
    if (setupOpen) void import("@/components/rail-rush/RailScene");
  }, [setupOpen]);

  const { level, bankId, cap, ordered, sound, setSound } = useRailStore();
  const saved = useSelectedBank(bankId);
  const playable = useMemo(() => playableOf(saved ? activeQuestions(saved) : DEFAULT_QUESTIONS, cap), [saved, cap]);
  const deck = useRef<QuestionDeck | null>(null);
  const [asked, setAsked] = useState<{ round: number; target: Obstacle; question: Question } | null>(null);
  useSharedSetup("rail-rush", (setup) => {
    useRailStore.setState({
      level: setup.level,
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      ordered: setup.ordered ?? false,
    });
    setSetupOpen(true);
  });

  // 打開設定或正在答題時火車停住，關掉接著開
  const rail = useRailGame(level, setupOpen || asked !== null);
  // 換了一局，上一局的題目就不算
  if (asked && asked.round !== rail.round) setAsked(null);
  const sounds = useSound();
  const { countdown, game, scene } = rail;

  useEffect(() => {
    if (!sound || !entered) return;
    if (scene === "play" && countdown > 0) sounds.playCountdownTick();
    // 只在倒數數字變的時候響
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, scene]);
  useEffect(() => {
    if (!sound || scene !== "crash") return;
    // 對上畫面撞下去的那一刻
    const id = setTimeout(sounds.playWrongSound, IMPACT_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  useEffect(() => {
    if (sound && entered && game.connected) sounds.playGoSound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.connected]);

  const press = (cell: Cell) => {
    const event = rail.press(cell);
    if (!sound || !event) return;
    if (event === "clear") sounds.playSubtractSound();
    else if (event === "rail") sounds.playAddSound();
    else sounds.playWrongSound();
  };
  /** 放鐵軌直接放；樹和石頭先答一題 */
  const onTap = (cell: Cell) => {
    const target = rail.tappable ? obstacleAt(game, cell) : undefined;
    if (!target) return press(cell);
    const drawn = drawFromDeck(playable, deck.current, Math.random, ordered);
    deck.current = drawn.deck;
    if (drawn.item) setAsked({ round: rail.round, target, question: drawn.item });
  };

  const actions = (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <Tip label="換一張地圖">
        <RefreshCWIcon className={ACTION_BTN} size={20} aria-label="換一張地圖" onClick={() => rail.restart()} />
      </Tip>
      <SettingsButton onClick={() => setSetupOpen(true)} />
      <SoundToggleButton on={sound} onToggle={setSound} />
      <Tip label="全螢幕">
        <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
      </Tip>
    </TooltipProvider>
  );

  return (
    <>
      <PageTemplate
        page={pageInfo}
        actions={actions}
        landing={{ startLabel: "開始使用", onStart: () => setSetupOpen(true), entered }}
      >
        {hydrated && (
          <RailStage
            rail={rail}
            onTap={onTap}
            sound={sound}
            onSettings={() => setSetupOpen(true)}
            quiz={
              asked && (
                <QuizCard
                  kind={asked.target.kind}
                  question={asked.question}
                  sound={sound}
                  covered={setupOpen}
                  onDone={(correct) => {
                    setAsked(null);
                    if (correct) press(asked.target.cell);
                  }}
                />
              )
            }
          />
        )}
      </PageTemplate>

      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0 sm:rounded-[1.5rem]">
          <SetupPanel
            onStart={() => {
              rail.restart(useRailStore.getState().level);
              setSetupOpen(false);
              setEntered(true);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
