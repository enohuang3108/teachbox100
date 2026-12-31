"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { DrawControls } from "./DrawControls";
import { DrawStage, SETUP_FRAME } from "./DrawStage";
import type { DrawVersion } from "./types";
import { readRound, useKeepRound, useSetupRound } from "./useSetupRound";
import { SetupPanel } from "@/components/dice/SetupPanel";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { faceLabel, ROLL_MS, rollDice } from "@/lib/dice/game";
import { useDiceStore } from "@/lib/dice/store";
import { defaultRng } from "@/lib/monopoly/rng";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { useSfxVolume } from "@/lib/audio";
import { Howl } from "howler";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

const pageInfo: PageWithKey = { ...pages.dice, key: "dice" };
const PIPS = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

let diceSound: Howl | undefined;
function playDiceSound(sfxVolume: number) {
  diceSound ??= new Howl({ src: ["/sounds/dice.mp3?v=2"] });
  diceSound.volume(0.85 * sfxVolume);
  // 延後到骰子落地翻滾的那一刻，按下當下就響會比畫面早
  window.setTimeout(() => diceSound?.play(), 460);
}

export function DicePage({ Scene, before, linkOf }: DrawVersion) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const { count: draftCount, mode: draftMode, faces: draftFaces, sound, setSound } = useDiceStore();

  const [roll, setRoll] = useState<{ id: number; values: number[] } | null>(null);
  const [rolling, setRolling] = useState(false);
  const sfxVolume = useSfxVolume();
  const [history, setHistory] = useState<string[]>([]);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const setup = useSetupRound(
    { count: draftCount, mode: draftMode, faces: draftFaces },
    useDiceStore.setState,
    () => {
      window.clearTimeout(timer.current);
      setRoll(null);
      setRolling(false);
      setHistory([]);
    },
  );
  const { open, show, started, round, changed, resume, panel } = setup;
  useKeepRound("dice", setup, history, setHistory);
  useSharedSetup("dice", (setup) => {
    useDiceStore.setState(setup);
    show();
  }, {
    losing: () => (readRound<{ progress: unknown[] }>("dice")?.progress.length ? "擲過的紀錄" : null),
    leave: setup.leave,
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
    if (sound) playDiceSound(sfxVolume);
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
      linkOf={linkOf}
      setup={{
        open: hydrated && open,
        started,
        panel: <SetupPanel {...panel} />,
        onClose: resume,
        play: {
          phoneRow: true,
          onSettings: () => !rolling && show(),
          sound,
          onSound: setSound,
          onExit: () => {
            window.clearTimeout(timer.current);
            setRolling(false);
            setup.leave();
          },
          leave: { title: "要離開骰子嗎？", description: "擲骰紀錄會清空，骰子的設定會留著。", cancel: "繼續擲" },
        },
      }}
    >
      {!hydrated ? before : (
        <DrawStage
          Scene={Scene}
          view="dice"
          started={started}
          dice={view}
          frame={started ? "inset-x-0 top-16 bottom-32 md:top-6 md:bottom-6" : SETUP_FRAME}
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
