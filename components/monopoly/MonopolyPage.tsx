"use client";

import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { GoalChip } from "@/components/monopoly/GoalChip";
import type { GameProps } from "@/components/monopoly/MonopolyGame";
import { SetupPanel } from "@/components/monopoly/SetupPanel";
import { usePause } from "@/components/molecules/PlayBar";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { SfxMuted, useAudioStore } from "@/lib/audio";
import { DEFAULT_QUESTIONS } from "@/lib/monopoly/default-questions";
import { preloadMonopoly } from "@/lib/monopoly/preload";
import { sameRound } from "@/lib/monopoly/round";
import { startGame } from "@/lib/monopoly/rules";
import { useMonopolyStore } from "@/lib/monopoly/store";
import { activeQuestions, useSelectedBank } from "@/lib/questions/library";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { setupBootScript, setupReady } from "@/lib/setup-boot";
import { cn } from "@/lib/utils";

const BOOT = setupBootScript("monopoly-game");
const never = () => () => {};
const pageInfo: PageWithKey = { ...pages.monopoly, key: "monopoly" };

/**
 * 大富翁的頁面。Game 是遊戲本體（連同它的 3D），preload 在背景抓它要用的東西。
 * canvas：自己引擎的版本，畫布在伺服器 HTML 就有、不等 React
 */
export function MonopolyPage({ Game, preload, canvas }: { Game: ComponentType<GameProps>; preload: () => void; canvas?: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  // 讀得到這台存的東西了。直接開網址時，HTML 與 React 接手的那一次還不行；站內換頁一開始就可以
  const known = useSyncExternalStore(never, () => true, () => false);
  // 換一局就換 key：走到一半的棋子、排隊中的過場都不留到下一局
  const [round, setRound] = useState(0);
  const [setupOpen, setSetupOpen] = useState(false);
  const pause = usePause();
  const sound = useAudioStore((s) => s.monopolySound);
  const { game, pausedAt, bankId, draftSettings, draftPlayers, rosterChanged, begin, restart, endNow } =
    useMonopolyStore();
  const saved = useSelectedBank(bankId);
  const questions = useMemo(() => (saved ? activeQuestions(saved) : DEFAULT_QUESTIONS), [saved]);

  useEffect(() => {
    // 局面存在瀏覽器裡，重整直接接著玩；設定開到一半重整也當作不改了
    if (useMonopolyStore.getState().pausedAt !== null) useMonopolyStore.getState().resume();
    setHydrated(true);
    preloadMonopoly(preload);
  }, [preload]);

  useSharedSetup("monopoly", (setup, bankId) => {
    useMonopolyStore.setState({
      game: null,
      pausedAt: null,
      rosterChanged: false,
      draftSettings: setup.settings,
      draftPlayers: setup.players,
      bankId,
    });
    setSetupOpen(false);
    setRound((n) => n + 1);
  }, {
    losing: () => {
      const { game } = useMonopolyStore.getState();
      return game && game.phase !== "gameover" ? "玩到一半的進度" : null;
    },
  });

  // 設定卡在 HTML 裡就開著，先用預設的設定畫
  const started = known && game !== null;
  const open = !started || setupOpen;
  useLayoutEffect(() => {
    if (known) setupReady();
  }, [known]);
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
  // 還沒開局時棋盤照設定擺好：人數、頭像改了馬上看得到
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
    <>
    <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: BOOT }} />
    <PageTemplate
        page={pageInfo}
        track={over ? "award" : "play"}
        setup={{
          open,
          started,
          panel,
          onClose: resume,
          play: {
            pause,
            onSettings: () => setSetupOpen(true),
            sound,
            onSound: (on) => useAudioStore.setState({ monopolySound: on }),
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
        {/* 棋盤的程式還沒到之前也要有高度，畫布才有地方放 */}
        <div className={cn("relative", !started && "max-md:hidden md:h-svh")}>
          {canvas}
          <SfxMuted value={!sound}>
            {hydrated && <Game key={round} preview={preview} onSettings={() => setSetupOpen(true)} />}
          </SfxMuted>
        </div>
    </PageTemplate>
    </>
  );
}
