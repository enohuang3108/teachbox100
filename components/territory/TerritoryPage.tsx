"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { Wipe } from "@/components/atoms/Wipe";
import { usePause } from "@/components/molecules/PlayBar";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { SetupPanel } from "@/components/territory/SetupPanel";
import { TerritoryStage, type SceneProps } from "@/components/territory/TerritoryStage";
import { useTerritoryGame } from "@/components/territory/useTerritoryGame";
import { useSound } from "@/lib/hooks/useSound";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { useTerritoryStore } from "@/lib/territory/store";

const pageInfo: PageWithKey = {
  ...pages["quiz-territory"],
  key: "quiz-territory",
};

/** lite：用自己的引擎畫（畫布在伺服器 HTML 就有，所以跟場景元件分開傳）；沒給就是 three.js 版。從路由傳進來，兩邊的程式才不會互相打包進去 */
export function TerritoryPage({ lite }: { lite?: { canvas: (started: boolean) => ReactNode; Scene: ComponentType<SceneProps> } }) {
  // persist 要等 client 才有資料；SEO 區塊在 PageTemplate 裡照常 SSR，只擋遊戲本體
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);

  const { bankId, cap, names, countdown, size, sound, setSound } = useTerritoryStore();
  const saved = useSelectedBank(bankId);
  useSharedSetup("quiz-territory", (setup) => {
    // 收到的題庫存進清單並選它，老師一眼看得到用的是哪份
    useTerritoryStore.setState({
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      names: setup.names,
      countdown: setup.countdown,
      size: setup.size,
    });
    // 朗讀偏好屬於這台裝置、四個出題遊戲共用，舊連結帶來的對方設定不套用
    setSetupOpen(true);
  });

  // 設定卡上現在的題庫與規則；round 是這一局開始時的那一份。
  // 每次 render 都 filter 會變成新陣列，遊戲會當成換了題庫而重開，所以 bank 包在 useMemo 裡
  const draft = useMemo(
    () => ({ bankId, bank: saved ? activeQuestions(saved) : DEFAULT_QUESTIONS, cap, countdown, size }),
    [bankId, saved, cap, countdown, size],
  );
  const [round, setRound] = useState(draft);
  // 比內容：改了又改回來就不用重開。隊名、注音、朗讀、音效不在裡面，隨時改都能接著玩
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(round), [draft, round]);

  const { playCorrectSound, playWrongSound, playCountdownTick, playGoSound } =
    useSound();
  const pause = usePause();
  const game = useTerritoryGame(
    round.bank,
    round.cap,
    round.countdown,
    round.size,
    (correct) => {
      if (!sound) return;
      if (correct) playCorrectSound();
      else playWrongSound();
    },
    sound,
    started && !setupOpen && !pause.frozen,
  );

  // 唸完後每換一個數字響一拍，選項出現時再響一聲「開始」
  const lastCount = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastCount.current;
    lastCount.current = game.countdown;
    if (!sound || prev === game.countdown) return;
    if (game.countdown !== null) playCountdownTick();
    else if (prev === 1 && game.question) playGoSound();
  }, [game.countdown, game.question, sound, playCountdownTick, playGoSound]);

  const begin = () => {
    setRound(draft);
    game.restart();
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；題庫與規則改回這一局用的 */
  const resume = () => {
    const { bankId, cap, countdown, size } = round;
    useTerritoryStore.setState({ bankId, cap, countdown, size });
    setSetupOpen(false);
  };
  const panel = !started || game.over ? (
    <SetupPanel
      playing={started}
      startLabel="開始比賽"
      onStart={begin}
      cancel={game.over ? { label: "回到結果", onClick: resume } : undefined}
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

  /** 離開這一局回設定頁；沒套用的改動留著 */
  const exit = () => {
    game.restart();
    setStarted(false);
    setSetupOpen(true);
  };

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open: hydrated && setupOpen,
        started,
        panel,
        onClose: resume,
        play: {
          pause,
          onSettings: () => setSetupOpen(true),
          sound,
          onSound: setSound,
          onRestart: game.restart,
          onExit: exit,
          onFinish: game.over || game.deciding ? undefined : game.finish,
          phoneRow: true,
        },
      }}
    >
      {lite?.canvas(started)}
      {hydrated && <TerritoryStage Scene={lite?.Scene} game={game} started={started} preview={draft} names={names} sound={sound} />}
      {/* 舞台要等 hydrate 才畫，筆刷不能等：伺服器 HTML 就要蓋著；手機設定頁沒有舞台就不蓋 */}
      {!lite && <Wipe island="castle" className={started ? undefined : "max-md:hidden"} />}
    </PageTemplate>
  );
}
