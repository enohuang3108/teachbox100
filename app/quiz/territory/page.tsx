"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import {
  GAME_STAGE_ID,
  PageTemplate,
} from "@/components/templates/PageTemplate";
import { SetupPanel } from "@/components/territory/SetupPanel";
import { TerritoryStage } from "@/components/territory/TerritoryStage";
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

export default function TerritoryPage() {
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
    started && !setupOpen,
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
      <SoundToggleButton on={sound} onToggle={setSound} />
      <Tip label="全螢幕">
        <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
      </Tip>
    </TooltipProvider>
  );

  return (
    <PageTemplate
      page={pageInfo}
      actions={actions}
      setup={{ open: hydrated && setupOpen, started, panel, onClose: resume }}
    >
      {hydrated && <TerritoryStage game={game} started={started} preview={draft} names={names} sound={sound} />}
    </PageTemplate>
  );
}
