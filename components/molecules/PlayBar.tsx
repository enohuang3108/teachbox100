"use client";

import type { PageWithKey } from "@/app/pages.config";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { Button } from "@/components/atoms/shadcn/button";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { UnitHelp } from "@/components/organisms/UnitHelp";
import { Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID } from "@/components/templates/PageTemplate";
import { PLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { LogOut, Pause, Play } from "lucide-react";
import { useState, type ReactNode } from "react";

/** 遊玩頁的暫停狀態。有計時的遊戲在 frozen 或設定開著時要停住 */
export function usePause() {
  const [paused, setPaused] = useState(false);
  /** 說明或確認視窗開著 */
  const [blocked, setBlocked] = useState(false);
  return { paused, setPaused, setBlocked, frozen: paused || blocked };
}

interface PlayBase {
  /** 沒有計時的練習、工具不給，就沒有暫停鈕 */
  pause?: ReturnType<typeof usePause>;
  onSettings: () => void;
  /** 確認過才會呼叫。沒有「一局」可以重來的單元不給，就沒有這顆鈕 */
  onRestart?: () => void;
  /** 確認過才會呼叫：回到這個單元的設定頁 */
  onExit: () => void;
  /** 離開前的確認文字；預設是「這一局的進度不會保留」，沒有一局的單元要換掉 */
  leave?: { title: string; description: string; cancel: string };
  /** 重新開始前的確認文字；預設是「這一局的進度會清掉」 */
  restart?: Partial<Copy>;
  /** 有結算畫面的遊戲：離開前多給一個「直接結算」 */
  onFinish?: () => void;
  /** 整局的倒數或目標，排在離開的右邊；手機放不下，移到離開的下面 */
  status?: ReactNode;
  /** 內容吃寬不吃高的單元（大富翁棋盤）：手機改成上面一排，兩側的寬度留給內容 */
  phoneRow?: boolean;
}

/** 聲音只有開關就給 sound；有自己的音量面板就給 audio（用 PLAY_BTN 的樣式）；不會出聲的工具給 audio: null，就沒有這顆 */
export type PlayControls = PlayBase & ({ sound: boolean; onSound: (on: boolean) => void } | { audio: ReactNode });

type Copy = { title: string; description: string; cancel: string; confirm: string };
const CONFIRM: Record<"exit" | "restart", Copy> = {
  exit: { title: "要離開這一局嗎？", description: "這一局的進度不會保留，會回到設定頁。", cancel: "繼續玩", confirm: "離開" },
  restart: { title: "要重新開始嗎？", description: "這一局的進度會清掉，從頭開始。", cancel: "繼續玩", confirm: "重新開始" },
};

/**
 * 遊玩頁浮在場景兩側的圓鈕，每個單元同一個順序：左上離開；右邊由上到下全螢幕、說明、聲音、設定、重新、暫停。
 * 練習與工具沒有一局、沒有計時，就少掉重新與暫停兩顆，其他順序不變。
 * 直排才不佔內容的高度；場景左右各讓一顆鈕的寬（手機 3.25rem、桌機 4rem）。中間不擋點擊。放在 #game-stage 裡，全螢幕時還在。
 */
export function PlayBar({
  page,
  setupOpen,
  play,
}: {
  page: PageWithKey;
  /** 設定開著：遊戲停住，動到遊戲的鈕先不能按 */
  setupOpen: boolean;
  play: PlayControls;
}) {
  const { pause, onSettings, onRestart, onExit, leave, restart, onFinish, status, phoneRow } = play;
  const paused = !!pause?.paused;
  const column = cn("flex flex-col gap-1 min-[360px]:gap-1.5 md:gap-2", phoneRow && "max-md:flex-row");
  const [asking, setAsking] = useState<keyof typeof CONFIRM>();
  // 關閉時字留著，不會在消失那一刻變掉
  const [copy, setCopy] = useState<Copy>(CONFIRM.exit);
  const ask = (what: keyof typeof CONFIRM) => {
    setCopy(what === "exit" ? { ...CONFIRM.exit, ...leave } : { ...CONFIRM.restart, ...restart });
    setAsking(what);
    pause?.setBlocked(true);
  };
  const close = () => {
    setAsking(undefined);
    pause?.setBlocked(false);
  };
  const confirm = () => {
    close();
    pause?.setPaused(false);
    if (asking === "restart") return onRestart?.();
    // 設定頁的頂列不在全螢幕那塊裡，離開時一起退出全螢幕
    if (document.fullscreenElement) document.exitFullscreen();
    onExit();
  };
  const pauseLabel = paused ? "繼續" : "暫停";

  return (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      {paused && !setupOpen && (
        <div className="bg-ink/45 animate-in fade-in-0 fixed inset-0 z-(--z-sticky) grid place-items-center">
          <button
            type="button"
            autoFocus
            onClick={() => pause?.setPaused(false)}
            className="bg-card text-ink text-h2 duration-press flex cursor-pointer items-center gap-3 rounded-full px-8 py-5 font-bold transition-transform ease-out active:scale-[0.97]"
          >
            <Play size={28} className="fill-current" aria-hidden />
            繼續遊戲
          </button>
        </div>
      )}
      <header
        className={cn(
          "pointer-events-none fixed inset-x-2 top-[calc(env(safe-area-inset-top)+0.75rem)] z-(--z-overlay) flex items-start justify-between md:inset-x-3",
          // 手機的設定卡差一點點蓋不滿，鈕會從邊緣露出來
          setupOpen && "max-md:invisible",
        )}
      >
        <h1 className="sr-only">{page.title}</h1>
        <Tip label="離開" side="right">
          <button type="button" aria-label="離開" onClick={() => ask("exit")} className={cn(PLAY_BTN, "pointer-events-auto")}>
            {/* 鈕在左邊，箭頭朝外 */}
            <LogOut size={20} className="-scale-x-100" aria-hidden />
          </button>
        </Tip>
        {status && <div className="max-md:absolute max-md:top-12 max-md:left-0 md:mr-auto md:ml-2">{status}</div>}
        <div className={cn("pointer-events-auto", column)}>
          <Tip label="全螢幕" side="left">
            <FullscreenButton targetId={GAME_STAGE_ID} className={PLAY_BTN} floatingExit={false} />
          </Tip>
          <UnitHelp pageKey={String(page.key)} page={page} className={PLAY_BTN} onOpenChange={pause?.setBlocked} />
          {"audio" in play ? (
            play.audio
          ) : (
            <SoundToggleButton on={play.sound} onToggle={play.onSound} className={PLAY_BTN} tipSide="left" />
          )}
          <div inert={setupOpen} className={column}>
            <SettingsButton onClick={onSettings} className={PLAY_BTN} tipSide="left" />
            {onRestart && (
              <Tip label="重新開始" side="left">
                <RefreshCWIcon className={PLAY_BTN} size={20} aria-label="重新開始" onClick={() => ask("restart")} />
              </Tip>
            )}
            {pause && (
              <Tip label={pauseLabel} side="left">
                <button type="button" aria-label={pauseLabel} onClick={() => pause.setPaused(!paused)} className={PLAY_BTN}>
                  {paused ? <Play size={20} aria-hidden /> : <Pause size={20} aria-hidden />}
                </button>
              </Tip>
            )}
          </div>
        </div>
      </header>
      <ConfirmDialog open={!!asking} {...copy} onCancel={close} onConfirm={confirm}>
        {onFinish && copy.confirm === CONFIRM.exit.confirm && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              close();
              pause?.setPaused(false);
              onFinish();
            }}
          >
            直接結算
          </Button>
        )}
      </ConfirmDialog>
    </TooltipProvider>
  );
}
