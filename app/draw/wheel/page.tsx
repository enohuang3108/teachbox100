"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { DrawControls } from "@/components/draw/DrawControls";
import { DrawStage, SETUP_FRAME } from "@/components/draw/DrawStage";
import { useSetupRound } from "@/components/draw/useSetupRound";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID, PageTemplate } from "@/components/templates/PageTemplate";
import { SetupPanel } from "@/components/wheel/SetupPanel";
import { useWheel } from "@/components/wheel/useWheel";
import { Wheel } from "@/components/wheel/Wheel";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { cn } from "@/lib/utils";
import { parseEntries } from "@/lib/wheel/game";
import { useWheelStore } from "@/lib/wheel/store";
import { useEffect, useMemo, useState } from "react";

const pageInfo: PageWithKey = { ...pages.wheel, key: "wheel" };

export default function WheelPage() {
  // persist 要等 client 才有資料；說明與 FAQ 照常 SSR，只擋轉盤本體
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const { text, removeOnPick, sound, setSound } = useWheelStore();
  const { open, show, started, round, changed, resume, panel } = useSetupRound({ text, removeOnPick }, useWheelStore.setState, () => wheel.restoreAll());
  useSharedSetup("wheel", (setup) => {
    useWheelStore.setState(setup);
    show();
  });
  const draft = useMemo(() => parseEntries(text), [text]);
  const entries = useMemo(() => parseEntries(round.text), [round.text]);
  const wheel = useWheel(entries, sound, round.removeOnPick);

  const exhausted = started && wheel.active.length < 2;
  // 剩一格時轉盤停用，最後那個人等於自動抽中，一起列進紀錄
  const records = exhausted && wheel.active[0] ? [...wheel.history, wheel.active[0].label] : wheel.history;
  const playing = wheel.active.map((e) => e.label).join("\n");
  // 打字時盤面跟著變；沒改就維持這一輪的樣子
  const view = useMemo(
    () => ({ labels: changed ? draft : playing.split("\n").filter(Boolean), rotation: wheel.rotation, spinMs: wheel.spinMs }),
    [changed, draft, playing, wheel.rotation, wheel.spinMs],
  );
  const blocked = exhausted || wheel.spinning || open;
  const spin = () => {
    if (!blocked) wheel.spin();
  };

  return (
    <PageTemplate
      page={pageInfo}
      setup={{ open: hydrated && open, started, panel: <SetupPanel {...panel} />, onClose: resume }}
      actions={
        <TooltipProvider delayDuration={350} skipDelayDuration={600}>
          <Tip label="全部放回">
            <RefreshCWIcon
              className={ACTION_BTN}
              size={20}
              aria-label="全部放回"
              onClick={() => !wheel.spinning && wheel.restoreAll()}
            />
          </Tip>
          <SettingsButton onClick={() => !wheel.spinning && show()} />
          <SoundToggleButton on={sound} onToggle={setSound} />
          <Tip label="全螢幕">
            <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
          </Tip>
        </TooltipProvider>
      }
    >
      {hydrated && (
        <DrawStage
          view="wheel"
          started={started}
          wheel={view}
          frame={
            started
              ? "inset-x-0 top-28 bottom-32 md:top-48 md:bottom-3 [#game-stage:fullscreen_&]:top-36"
              : SETUP_FRAME
          }
          onTap={(key) => key === "wheel" && spin()}
        >
          {(flat) =>
            started && (
              <>
                {/* 抽到的結果在指針上方，下一次轉才拿掉 */}
                <div
                  className="pointer-events-none absolute inset-x-4 top-2 flex flex-col items-center text-center md:inset-x-68 md:top-20 [#game-stage:fullscreen_&]:top-4"
                  aria-live="polite"
                >
                  {wheel.result !== null && !wheel.spinning && (
                    <>
                      <span className="text-caption text-ink-soft">抽到了</span>
                      {/* 長名字縮小，才不會壓到指針或左上的紀錄 */}
                      <span
                        className={cn(
                          "text-ink animate-in fade-in-0 zoom-in-95 leading-tight break-all duration-200",
                          wheel.result.length > 8 ? "text-h1" : "text-hero",
                        )}
                      >
                        {wheel.result}
                      </span>
                    </>
                  )}
                </div>
                {flat && (
                  <div className="absolute inset-x-4 top-32 bottom-32 grid place-items-center md:top-52 md:bottom-6">
                    <Wheel
                      labels={view.labels}
                      rotation={view.rotation}
                      spinMs={view.spinMs}
                      spinning={wheel.spinning}
                      disabled={exhausted}
                      onSpin={spin}
                    />
                  </div>
                )}
                <DrawControls
                  records={records}
                  left={round.removeOnPick ? entries.length - records.length : undefined}
                  total={entries.length}
                  unit="個"
                  recordOpen
                  action={{ label: "旋轉", onClick: spin, disabled: blocked }}
                  exhausted={exhausted}
                  onRestore={wheel.restoreAll}
                />
              </>
            )
          }
        </DrawStage>
      )}
    </PageTemplate>
  );
}
