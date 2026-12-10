"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { DrawStage, SETUP_FRAME } from "@/components/draw/DrawStage";
import type { IchibanView } from "@/components/draw/types";
import { IchibanPrizeList } from "@/components/ichiban/IchibanPrizeList";
import { IchibanSettings } from "@/components/ichiban/IchibanSettings";
import { IchibanTearControls } from "@/components/ichiban/IchibanTearCard";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
import { BOARD_MAX } from "@/lib/ichiban/board";
import { prizeTotal, type IchibanPrize } from "@/lib/ichiban/prizes";
import { useIchibanStore } from "@/lib/ichiban/store";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { cn } from "@/lib/utils";
import { useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";

const pageInfo: PageWithKey = { ...pages.ichiban, key: "ichiban" };

/** 籤從攤子飄到畫面前要多久（毫秒），跟 components/draw/ichiban-board.js 的 BOARD_MS.pick 一樣 */
const PICK_MS = 900;

/** 左右鍵在籤之間移動，Enter 拿下來 */
function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
  buttons.at((at + step) % buttons.length)?.focus();
}

export default function IchibanPage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [started, setStarted] = useState(false);
  const [open, setOpen] = useState(true);
  useSharedSetup("ichiban", ({ prizes }) => {
    useIchibanStore.getState().setPrizes(prizes);
    setOpen(true);
  });
  const { prizes, pool, slots, sound, setSound, confirmDraw } = useIchibanStore();

  // 設定時攤子跟著草稿的張數；開始後照這一套剩下的籤
  const [draftTotal, setDraftTotal] = useState(() => prizeTotal(prizes));
  const [chosen, setChosen] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [prize, setPrize] = useState<IchibanPrize | null>(null);
  const progress = useMotionValue(0);
  const reduceMotion = useReducedMotion();
  const view = useMemo<IchibanView>(
    () =>
      started
        ? { total: prizeTotal(prizes), slots, chosen, prize }
        : { total: draftTotal, slots: Array.from({ length: draftTotal }, (_, i) => i), chosen: null, prize: null },
    [started, prizes, slots, chosen, prize, draftTotal],
  );

  // 票飄到畫面前才寫上獎項、可以撕
  useEffect(() => {
    if (chosen === null) return;
    const id = setTimeout(() => setPrize(prizes[pool[chosen]]), reduceMotion ? 0 : PICK_MS);
    return () => clearTimeout(id);
  }, [chosen, prizes, pool, reduceMotion]);

  const choose = (index: number) => {
    if (chosen !== null || open) return;
    progress.set(0);
    setFocused(null);
    setChosen(index);
  };
  const putBack = () => {
    progress.set(0);
    setPrize(null);
    setChosen(null);
  };

  return (
    <PageTemplate
      page={pageInfo}
      actions={
        <TooltipProvider delayDuration={350} skipDelayDuration={600}>
          <SettingsButton onClick={() => setOpen(true)} />
          <SoundToggleButton on={sound} onToggle={setSound} />
          <Tip label="全螢幕">
            <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
          </Tip>
        </TooltipProvider>
      }
      setup={{
        open: hydrated && open,
        started,
        onClose: () => setOpen(false),
        panel: (
          // 分享連結會在設定卡打開後才把獎項寫進來，換 key 讓草稿重讀
          <IchibanSettings
            key={JSON.stringify(prizes)}
            playing={started}
            startLabel={started ? "重新開一套" : "開始"}
            cancel={started ? { label: "繼續抽", onClick: () => setOpen(false) } : undefined}
            onTotal={setDraftTotal}
            onStart={() => {
              putBack();
              setOpen(false);
              setStarted(true);
            }}
          />
        ),
      }}
    >
      {hydrated && (
        <DrawStage
          view="ichiban"
          started={started}
          ichiban={view}
          peel={progress}
          lifted={focused}
          onTicket={started && chosen === null && !open ? choose : undefined}
          frame={
            started
              ? "inset-x-2 top-16 bottom-6 md:inset-x-0 md:top-32 xl:top-24 [#game-stage:fullscreen_&]:top-16 xl:[#game-stage:fullscreen_&]:top-6"
              : SETUP_FRAME
          }
        >
          {(flat) =>
            started && (
              <>
                <IchibanPrizeList />
                <h1 className="sr-only">{prize ? "一番賞：沿著封條撕開" : "一番賞：挑一張籤"}</h1>
                {/* 3D 攤子上的籤用滑鼠點；這一排給鍵盤與讀螢幕器，畫不出 3D 時直接看得到 */}
                {chosen === null && pool.length > 0 && (
                  <ul
                    aria-label="攤子上的籤"
                    onKeyDown={moveFocus}
                    className={cn(
                      flat
                        ? "absolute inset-x-4 top-24 bottom-4 flex flex-wrap content-center justify-center gap-3 overflow-y-auto md:top-32 xl:left-72"
                        : "sr-only",
                    )}
                  >
                    {slots.slice(0, BOARD_MAX).map((slot, i) => (
                      <li key={slot}>
                        <button
                          type="button"
                          tabIndex={i === (focused ?? 0) ? 0 : -1}
                          onFocus={() => setFocused(i)}
                          onBlur={() => setFocused(null)}
                          onClick={() => choose(i)}
                          className="bg-card border-ink text-ink hover:bg-accent rounded-xl border-2 px-6 py-4 font-bold"
                        >
                          第 {slot + 1} 張籤
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {pool.length === 0 && (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
                    <p className="bg-card text-h3 text-ink rounded-2xl px-6 py-4 text-center shadow-sm">
                      籤全部抽完了，到設定重新開一套
                    </p>
                  </div>
                )}
                {prize && (
                  <IchibanTearControls
                    key={slots[chosen!]}
                    prize={prize}
                    progress={progress}
                    flat={flat}
                    onBack={putBack}
                    onConfirm={() => {
                      setPrize(null);
                      setChosen(null);
                      confirmDraw(chosen!);
                    }}
                  />
                )}
              </>
            )
          }
        </DrawStage>
      )}
    </PageTemplate>
  );
}
