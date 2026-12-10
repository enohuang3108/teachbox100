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
import { Wipe } from "@/components/atoms/Wipe";
import { CannonStage } from "@/components/cannon/CannonStage";
import { SetupPanel } from "@/components/cannon/SetupPanel";
import { useCannonGame, type Round } from "@/components/cannon/useCannonGame";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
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

export default function CannonPage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const [confirmEnd, setConfirmEnd] = useState(false);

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
  const game = useCannonGame(round, setupOpen);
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
        setup={{ open: hydrated && setupOpen, started, panel, onClose: resume }}
      >
        {hydrated && (
          <CannonStage
            game={game}
            started={started}
            names={names}
            sound={sound}
            onLanded={landSound}
            onSettings={() => setSetupOpen(true)}
          />
        )}
        {/* 舞台要等 hydrate 才畫，筆刷不能等：伺服器 HTML 就要蓋著，從首頁換過來才接得上；手機設定頁沒有舞台就不蓋 */}
        <Wipe island="castle" className={started ? undefined : "max-md:hidden"} />
      </PageTemplate>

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
