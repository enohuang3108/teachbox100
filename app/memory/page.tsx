"use client";

import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { pages, type PageWithKey } from "@/app/pages.config";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { MemoryStage } from "@/components/memory/MemoryStage";
import { SetupPanel } from "@/components/memory/SetupPanel";
import { useMemoryGame } from "@/components/memory/useMemoryGame";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import {
  GAME_STAGE_ID,
  PageTemplate,
} from "@/components/templates/PageTemplate";
import { useMemoryStore } from "@/lib/memory/store";
import { useEffect, useMemo, useState } from "react";

const pageInfo: PageWithKey = { ...pages.memory, key: "memory" };

export default function MemoryPage() {
  // persist 要等 client 才有資料；SEO 區塊在 PageTemplate 裡照常 SSR，只擋遊戲本體
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  useSharedSetup("memory", (setup) => {
    useMemoryStore.setState(setup);
    setSetupOpen(true);
  });
  const { deck, preview, sound, setSound, back } = useMemoryStore();
  // 設定卡改的是 store；round 是這一局開始時的牌組。開局先看要不要偷看，只在開局用，不放進來
  const [round, setRound] = useState(deck);
  const changed = useMemo(() => JSON.stringify(deck) !== JSON.stringify(round), [deck, round]);
  const game = useMemoryGame(round, preview, sound);

  // 牌組換了要等 round 更新後的那次 render 才洗牌，start 才拿得到新牌組
  const [dealt, setDealt] = useState(0);
  useEffect(() => {
    if (dealt) game.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealt]);

  const begin = () => {
    setRound(deck);
    setDealt((n) => n + 1);
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；牌組改回這一局用的 */
  const resume = () => {
    useMemoryStore.setState({ deck: round });
    setSetupOpen(false);
  };
  const panel = !started || game.done ? (
    <SetupPanel
      playing={started}
      startLabel="開始遊戲"
      onStart={begin}
      cancel={game.done ? { label: "回到結果", onClick: resume } : undefined}
    />
  ) : changed ? (
    <SetupPanel
      playing
      startLabel="重新開始"
      onStart={begin}
      cancel={{ label: "不改了，繼續", onClick: resume }}
      note="改了牌組，要重新開始"
    />
  ) : (
    <SetupPanel playing startLabel="繼續遊戲" onStart={resume} note="遊戲暫停中" />
  );

  const actions = (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <Tip label="再玩一次">
        <RefreshCWIcon
          className={ACTION_BTN}
          size={20}
          aria-label="再玩一次"
          onClick={game.start}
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
      {hydrated && (
        <MemoryStage
          game={game}
          started={started}
          deck={deck}
          back={back}
          sound={sound}
          onSettings={() => setSetupOpen(true)}
        />
      )}
    </PageTemplate>
  );
}
