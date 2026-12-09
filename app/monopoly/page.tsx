"use client";

import dynamic from "next/dynamic";
import { Flag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { StageIsland } from "@/components/atoms/StageIsland";
import { STAGE_COLORS } from "@/components/home/stage";
import { ActionConfirm } from "@/components/monopoly/ActionConfirm";
import { AudioSettings } from "@/components/monopoly/AudioSettings";
import { GoalChip } from "@/components/monopoly/GoalChip";
import { SetupPanel } from "@/components/monopoly/SetupPanel";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
import { DEFAULT_QUESTIONS } from "@/lib/monopoly/default-questions";
import { preloadMonopoly } from "@/lib/monopoly/preload";
import { sameRound } from "@/lib/monopoly/round";
import { startGame } from "@/lib/monopoly/rules";
import { useMonopolyStore } from "@/lib/monopoly/store";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { cn } from "@/lib/utils";

// three.js 與 howler 只在瀏覽器跑；頁面其他部分照常 SSR，說明與 FAQ 才進得了 HTML
const MonopolyGame = dynamic(() => import("@/components/monopoly/MonopolyGame"), { ssr: false });

const pageInfo: PageWithKey = { ...pages.monopoly, key: "monopoly" };

export default function MonopolyPage() {
  const [hydrated, setHydrated] = useState(false);
  // 換一局就換 key：走到一半的棋子、排隊中的過場都不留到下一局
  const [round, setRound] = useState(0);
  const [confirm, setConfirm] = useState<"restart" | "end" | null>(null);
  const { game, pausedAt, bankId, draftSettings, draftPlayers, rosterChanged, begin, restart, pause, resume, endNow } =
    useMonopolyStore();
  const saved = useSelectedBank(bankId);
  const questions = useMemo(() => (saved ? activeQuestions(saved) : DEFAULT_QUESTIONS), [saved]);

  useEffect(() => {
    // 局面存在瀏覽器裡，重整直接接著玩；設定開到一半重整也當作不改了
    if (useMonopolyStore.getState().pausedAt !== null) useMonopolyStore.getState().resume();
    setHydrated(true);
    preloadMonopoly();
  }, []);

  useSharedSetup("monopoly", (setup) => {
    useMonopolyStore.setState({
      game: null,
      pausedAt: null,
      rosterChanged: false,
      draftSettings: setup.settings,
      draftPlayers: setup.players,
      bankId: receiveSharedBank(setup.questions, setup.title),
    });
    setRound((n) => n + 1);
  });

  const started = hydrated && game !== null;
  const open = hydrated && (!started || pausedAt !== null);
  const over = game?.phase === "gameover";
  const changed = useMemo(
    () => game !== null && (rosterChanged || !sameRound(game, draftSettings, draftPlayers, questions)),
    [game, rosterChanged, draftSettings, draftPlayers, questions],
  );
  // 還沒開局時棋盤照設定擺好：人數、頭像、起始金額改了馬上看得到
  const preview = useMemo(() => startGame(draftSettings, [], draftPlayers, 0), [draftSettings, draftPlayers]);

  const start = () => {
    // 從設定頁第一次開始是同一個棋盤接下去，鏡頭才拉得回來
    if (started) setRound((n) => n + 1);
    begin(questions);
  };

  const panel = !started || over ? (
    <SetupPanel
      playing={started}
      startLabel="開始遊戲"
      onStart={start}
      cancel={over ? { label: "回到結果", onClick: resume } : undefined}
    />
  ) : changed ? (
    <SetupPanel
      playing
      startLabel="重新開始"
      onStart={start}
      cancel={{ label: "不改了，繼續", onClick: resume }}
      note="改了題庫、人數或規則，要重新開始"
    />
  ) : (
    <SetupPanel playing startLabel="繼續遊戲" onStart={resume} note="遊戲暫停中" />
  );

  const actions = (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <span className="mr-1 max-md:hidden">
        <GoalChip />
      </span>
      <Tip label="重新開始">
        <RefreshCWIcon className={ACTION_BTN} size={20} aria-label="重新開始" onClick={() => setConfirm("restart")} />
      </Tip>
      <Tip label="結束遊戲">
        <span>
          <button
            type="button"
            className={`${ACTION_BTN} inline-grid place-items-center disabled:opacity-40`}
            aria-label="結束遊戲"
            disabled={over}
            onClick={() => setConfirm("end")}
          >
            <Flag size={20} aria-hidden />
          </button>
        </span>
      </Tip>
      <SettingsButton onClick={pause} />
      <AudioSettings />
      <Tip label="全螢幕">
        <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
      </Tip>
    </TooltipProvider>
  );

  return (
    <>
      <PageTemplate page={pageInfo} actions={actions} setup={{ open, started, panel, onClose: resume }}>
        {/* 棋盤的程式還沒到之前也要有高度，島才放得下 */}
        <div className={cn("relative", !started && "max-md:hidden md:h-svh")}>
          <StageIsland island="monopoly" background={STAGE_COLORS[3]} />
          {hydrated && <MonopolyGame key={round} preview={preview} onSettings={pause} />}
        </div>
      </PageTemplate>

      {confirm === "restart" && (
        <ActionConfirm
          title="重新開始遊戲？"
          body="目前的進度會清掉，用同樣的題庫、玩家與規則從頭開始。"
          confirmLabel="重新開始"
          onConfirm={() => {
            setConfirm(null);
            setRound((n) => n + 1);
            restart();
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === "end" && (
        <ActionConfirm
          title="結束遊戲、進入結算？"
          body="不等結束條件，現在就加上加分條件排名次。還沒答完的題目不算。"
          confirmLabel="結束並結算"
          onConfirm={() => {
            setConfirm(null);
            endNow();
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </>
  );
}
