"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { Wipe } from "@/components/atoms/Wipe";
import { AudioSettings } from "@/components/monopoly/AudioSettings";
import { GoalChip } from "@/components/monopoly/GoalChip";
import { SetupPanel } from "@/components/monopoly/SetupPanel";
import { usePause } from "@/components/molecules/PlayBar";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { DEFAULT_QUESTIONS } from "@/lib/monopoly/default-questions";
import { preloadMonopoly } from "@/lib/monopoly/preload";
import { sameRound } from "@/lib/monopoly/round";
import { startGame } from "@/lib/monopoly/rules";
import { useMonopolyStore } from "@/lib/monopoly/store";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { cn } from "@/lib/utils";

// three.js 與 howler 只在瀏覽器跑；頁面其他部分照常 SSR，說明與 FAQ 才進得了 HTML
const loadGame = () => import("@/components/monopoly/MonopolyGame");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname.startsWith("/monopoly")) void loadGame();
const MonopolyGame = dynamic(loadGame, { ssr: false });

const pageInfo: PageWithKey = { ...pages.monopoly, key: "monopoly" };

export default function MonopolyPage() {
  const [hydrated, setHydrated] = useState(false);
  // 換一局就換 key：走到一半的棋子、排隊中的過場都不留到下一局
  const [round, setRound] = useState(0);
  const [setupOpen, setSetupOpen] = useState(false);
  const pause = usePause();
  const { game, pausedAt, bankId, draftSettings, draftPlayers, rosterChanged, begin, restart, endNow } =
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
    setSetupOpen(false);
    setRound((n) => n + 1);
  });

  const started = hydrated && game !== null;
  const open = hydrated && (!started || setupOpen);
  const resume = () => setSetupOpen(false);
  // 設定、暫停、說明、確認視窗任何一個開著就停錶；關掉時把停掉的時間補回去
  const hold = setupOpen || pause.frozen;
  useEffect(() => {
    if (!started || hold === (pausedAt !== null)) return;
    const store = useMonopolyStore.getState();
    if (hold) store.pause();
    else store.resume();
  }, [started, hold, pausedAt]);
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
    setSetupOpen(false);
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

  return (
    <PageTemplate
        page={pageInfo}
        setup={{
          open,
          started,
          panel,
          onClose: resume,
          play: {
            pause,
            onSettings: () => setSetupOpen(true),
            audio: <AudioSettings />,
            onRestart: () => {
              setRound((n) => n + 1);
              restart();
            },
            onExit: () => {
              useMonopolyStore.setState({ game: null, pausedAt: null, rosterChanged: false });
              setSetupOpen(false);
              setRound((n) => n + 1);
            },
            onFinish: over ? undefined : endNow,
            status: <GoalChip />,
            phoneRow: true,
          },
        }}
      >
        {/* 棋盤的程式還沒到之前也要有高度，筆刷才蓋得滿 */}
        <div className={cn("relative", !started && "max-md:hidden md:h-svh")}>
          {hydrated && <MonopolyGame key={round} preview={preview} onSettings={() => setSetupOpen(true)} />}
          <Wipe island="monopoly" />
        </div>
    </PageTemplate>
  );
}
