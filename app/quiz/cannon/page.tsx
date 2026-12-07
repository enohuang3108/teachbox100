"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { Flag } from "lucide-react";
import { Button } from "@/components/atoms/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/atoms/shadcn/dialog";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { CannonStage } from "@/components/cannon/CannonStage";
import { SetupPanel } from "@/components/cannon/SetupPanel";
import { useCannonGame } from "@/components/cannon/useCannonGame";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
import { useSound } from "@/lib/hooks/useSound";
import { useCannonStore } from "@/lib/cannon/store";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { useSharedSetup } from "@/lib/share/useSharedSetup";

const pageInfo: PageWithKey = {
  ...pages["quiz-cannon"],
  key: "quiz-cannon",
};

export default function CannonPage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [entered, setEntered] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [confirmSettings, setConfirmSettings] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  // 老師在設定時就先抓 3D 場景（three.js 與城堡），按開始時不用再等下載
  useEffect(() => {
    if (setupOpen) void import("@/components/cannon/CannonScene");
  }, [setupOpen]);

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

  // 每次 render 都 filter 會變成新陣列，遊戲會當成換了題庫而重開
  const active = useMemo(() => (saved ? activeQuestions(saved) : DEFAULT_QUESTIONS), [saved]);
  const game = useCannonGame(active, cap, { durability });
  useGameSounds(game.state, sound);

  const begin = () => {
    game.restart();
    setSetupOpen(false);
    setEntered(true);
  };
  const inProgress = game.state.phase === "countdown" || game.state.phase === "quiz";
  const openSettings = () => {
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
      <Tip label="結束本局">
        <span>
          <button
            type="button"
            className={`${ACTION_BTN} inline-grid place-items-center disabled:opacity-40`}
            aria-label="結束本局"
            disabled={game.state.phase !== "quiz"}
            onClick={() => setConfirmEnd(true)}
          >
            <Flag size={20} aria-hidden />
          </button>
        </span>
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
          <CannonStage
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
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title="現在結束這一局？"
        description="比兩隊城堡剩下的耐久，多的一隊獲勝，一樣多是和局。"
        cancel="繼續比"
        confirm="結束本局"
        onConfirm={() => {
          setConfirmEnd(false);
          game.end();
        }}
      />

      <ConfirmDialog
        open={confirmSettings}
        onOpenChange={setConfirmSettings}
        title="離開這一局？"
        description="城堡會恢復原狀，回到設定後要重新開始。"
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
  state: ReturnType<typeof useCannonGame>["state"],
  enabled: boolean,
) {
  const { playCorrectSound, playWrongSound, playBonusSound, playSubtractSound, playCountdownTick, playGoSound } = useSound();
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

  // 開砲：強化彈另外一聲；重開時砲彈數歸零不響
  useEffect(() => {
    const more = shots > previousShots.current;
    previousShots.current = shots;
    if (!enabled || !more) return;
    if (lastShot?.strong) playBonusSound();
    else playSubtractSound();
  }, [enabled, shots, lastShot, playBonusSound, playSubtractSound]);
}
