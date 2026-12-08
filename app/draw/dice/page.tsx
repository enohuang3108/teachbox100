"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { DrawControls } from "@/components/draw/DrawControls";
import { DrawStage, SETUP_FRAME } from "@/components/draw/DrawStage";
import { useSetupRound } from "@/components/draw/useSetupRound";
import { SetupPanel } from "@/components/dice/SetupPanel";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import {
  GAME_STAGE_ID,
  PageTemplate,
} from "@/components/templates/PageTemplate";
import { faceLabel, ROLL_MS, rollDice } from "@/lib/dice/game";
import { useDiceStore } from "@/lib/dice/store";
import { defaultRng } from "@/lib/monopoly/rng";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { Howl } from "howler";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

const pageInfo: PageWithKey = { ...pages.dice, key: "dice" };
const PIPS = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

let diceSound: Howl | undefined;
function playDiceSound() {
  diceSound ??= new Howl({ src: ["/sounds/dice.mp3?v=2"], volume: 0.6 });
  // 延後到骰子落地翻滾的那一刻，按下當下就響會比畫面早
  window.setTimeout(() => diceSound?.play(), 460);
}

export default function DicePage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const { count: draftCount, mode: draftMode, faces: draftFaces, sound, setSound } = useDiceStore();

  const [roll, setRoll] = useState<{ id: number; values: number[] } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const { open, show, started, round, changed, resume, panel } = useSetupRound(
    { count: draftCount, mode: draftMode, faces: draftFaces },
    useDiceStore.setState,
    () => {
      window.clearTimeout(timer.current);
      setRoll(null);
      setRolling(false);
      setHistory([]);
    },
  );
  useSharedSetup("dice", (setup) => {
    useDiceStore.setState(setup);
    show();
  });
  // 改設定時骰盤跟著變；沒改就維持這一輪擲出來的樣子
  const view = useMemo(() => (changed ? undefined : { ...round, roll }), [changed, round, roll]);

  const label = (values: number[]) => values.map((v) => faceLabel(v, round.mode, round.faces));
  const blocked = !started || rolling || open;

  const throwDice = () => {
    if (blocked) return;
    const values = rollDice(round.count, defaultRng);
    setRoll({ id: Date.now(), values });
    setRolling(true);
    if (sound) playDiceSound();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = window.setTimeout(
      () => {
        setRolling(false);
        const text = label(values).join("、");
        const total = values.reduce((sum, v) => sum + v, 0);
        setHistory((h) => [...h, round.mode === "number" && values.length > 1 ? `${text}（${total}）` : text]);
      },
      reduced ? 0 : ROLL_MS,
    );
  };

  return (
    <PageTemplate
      page={pageInfo}
      setup={{ open: hydrated && open, started, panel: <SetupPanel {...panel} />, onClose: resume }}
      actions={
        <TooltipProvider delayDuration={350} skipDelayDuration={600}>
          <SettingsButton onClick={() => !rolling && show()} />
          <SoundToggleButton on={sound} onToggle={setSound} />
          <Tip label="全螢幕">
            <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
          </Tip>
        </TooltipProvider>
      }
    >
      {hydrated && (
        <DrawStage
          view="dice"
          started={started}
          dice={view}
          frame={started ? "inset-x-0 top-4 bottom-32 md:top-24 md:bottom-6 [#game-stage:fullscreen_&]:top-6" : SETUP_FRAME}
          onTap={(key) => key === "dice" && throwDice()}
        >
          {(flat) =>
            started && (
              <>
                {/* 結果看骰子就好，這份只給報讀軟體 */}
                <div className="sr-only" aria-live="polite">
                  {roll && !rolling && (
                    <p data-testid="dice-result">
                      {label(roll.values).map((text, i) => (
                        <Fragment key={i}>
                          {i > 0 && "、"}
                          <span>{text}</span>
                        </Fragment>
                      ))}
                    </p>
                  )}
                </div>
                {flat && roll && !rolling && (
                  <div aria-hidden className="text-ink text-hero absolute inset-x-4 top-24 bottom-56 flex flex-wrap place-content-center items-center gap-6">
                    {roll.values.map((v, i) => (
                      <span key={i} className={round.mode === "number" ? "text-8xl" : undefined}>
                        {round.mode === "number" ? PIPS[v - 1] : round.faces[v - 1]}
                      </span>
                    ))}
                  </div>
                )}
                <DrawControls
                  title="擲骰紀錄"
                  empty="還沒擲。"
                  wrap
                  records={history}
                  unit="次"
                  recordOpen
                  action={{ label: "擲骰", onClick: throwDice, disabled: blocked }}
                />
              </>
            )
          }
        </DrawStage>
      )}
    </PageTemplate>
  );
}
