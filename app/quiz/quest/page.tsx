"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { Button } from "@/components/atoms/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/atoms/shadcn/dialog";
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

  const [entered, setEntered] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [confirmSettings, setConfirmSettings] = useState(false);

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

  // 每次 render 都 filter 會變成新陣列，遊戲會當成換了題庫而重開
  const active = useMemo(() => (saved ? activeQuestions(saved) : DEFAULT_QUESTIONS), [saved]);
  const game = useQuestGame(active, cap, { mode, monsters, hearts });
  useGameSounds(game.state, sound);

  const begin = () => {
    game.restart();
    setSetupOpen(false);
    setEntered(true);
  };
  const openSettings = () => {
    const inProgress = game.state.phase === "countdown" || game.state.phase === "quiz";
    if (inProgress) setConfirmSettings(true);
    else setSetupOpen(true);
  };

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
      <SettingsButton onClick={openSettings} />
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
        landing={{
          startLabel: "開始使用",
          onStart: () => setSetupOpen(true),
          entered,
        }}
      >
        {hydrated && (
          <QuestStage
            game={game}
            names={names}
            sound={sound}
            onSettings={() => setSetupOpen(true)}
          />
        )}
      </PageTemplate>

      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0 sm:rounded-[1.5rem]">
          <SetupPanel onStart={begin} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmSettings}
        onOpenChange={setConfirmSettings}
        title="離開這一局？"
        description="怪物和心都會重來，回到設定後要重新開始。"
        cancel="繼續比"
        confirm="回到設定"
        onConfirm={() => {
          setConfirmSettings(false);
          setSetupOpen(true);
        }}
      />
    </>
  );
}

function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  cancel,
  confirm,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  cancel: string;
  confirm: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>{cancel}</Button>
          <Button variant="destructive" onClick={onConfirm}>{confirm}</Button>
        </div>
      </DialogContent>
    </Dialog>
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
