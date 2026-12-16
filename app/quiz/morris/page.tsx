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
import { MorrisStage } from "@/components/morris/MorrisStage";
import { SetupPanel } from "@/components/morris/SetupPanel";
import { useMorrisGame } from "@/components/morris/useMorrisGame";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
import { useSound } from "@/lib/hooks/useSound";
import { useMorrisStore } from "@/lib/morris/store";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { FlagOff } from "lucide-react";

const pageInfo: PageWithKey = {
  ...pages["quiz-morris"],
  key: "quiz-morris",
};

export default function MorrisPage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const [confirmEnd, setConfirmEnd] = useState(false);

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

  const game = useMorrisGame(round.bank, round.cap, setupOpen);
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
      <Tip label="結束本局">
        <button
          type="button"
          aria-label="結束本局"
          className={`${ACTION_BTN} flex items-center justify-center`}
          disabled={!started || over}
          onClick={() => setConfirmEnd(true)}
        >
          <FlagOff size={20} />
        </button>
      </Tip>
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
        setup={{ open: hydrated && setupOpen, started, panel, onClose: resume }}
      >
        {hydrated && (
          <MorrisStage
            game={game}
            started={started}
            names={names}
            sound={sound}
            onSettings={() => setSetupOpen(true)}
          />
        )}
      </PageTemplate>

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title="要以和局結束嗎？"
        description="最後的棋盤會保留在結果畫面。"
        cancel="繼續比"
        confirm="結束本局"
        onConfirm={() => {
          setConfirmEnd(false);
          game.endAsDraw();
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
