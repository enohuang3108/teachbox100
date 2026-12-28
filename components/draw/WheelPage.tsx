"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { DrawControls } from "./DrawControls";
import { DrawStage, SETUP_FRAME } from "./DrawStage";
import type { DrawVersion } from "./types";
import { readRound, useKeepRound, useSetupRound } from "./useSetupRound";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { SetupPanel } from "@/components/wheel/SetupPanel";
import { useWheel } from "@/components/wheel/useWheel";
import { Wheel } from "@/components/wheel/Wheel";
import { useSettledText } from "@/lib/hooks/useSettledText";
import { loadSounds } from "@/lib/hooks/useSound";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { cn } from "@/lib/utils";
import { parseEntries } from "@/lib/wheel/game";
import { useWheelStore } from "@/lib/wheel/store";
import { useEffect, useMemo, useState } from "react";

const pageInfo: PageWithKey = { ...pages.wheel, key: "wheel" };

export function WheelPage({ Scene, before, linkOf }: DrawVersion) {
  // persist 要等 client 才有資料；說明與 FAQ 照常 SSR，只擋轉盤本體
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const { text, removeOnPick, sound, setSound } = useWheelStore();
  const setup = useSetupRound({ text, removeOnPick }, useWheelStore.setState, () => {
    if (sound) loadSounds("wheel-spin", "wheel-win");
    wheel.restoreAll();
  });
  const { open, show, started, round, changed, resume, panel } = setup;
  useSharedSetup("wheel", (setup) => {
    useWheelStore.setState(setup);
    show();
  }, {
    losing: () => (readRound<{ progress: { history: unknown[] } }>("wheel")?.progress.history.length ? "抽過的紀錄" : null),
    leave: setup.leave,
  });
  // 每打一個字就重畫盤面會一直跳，停下來才換
  const settled = useSettledText(text, 800);
  const draft = useMemo(() => parseEntries(settled), [settled]);
  const entries = useMemo(() => parseEntries(round.text), [round.text]);
  const wheel = useWheel(entries, sound, round.removeOnPick);
  useKeepRound("wheel", setup, wheel.progress, wheel.load);

  const exhausted = started && wheel.active.length < 2;
  // 剩一格時轉盤停用，最後那個人等於自動抽中，一起列進紀錄
  const records = exhausted && wheel.active[0] ? [...wheel.history, wheel.active[0].label] : wheel.history;
  const playing = wheel.active.map((e) => e.label).join("\n");
  // 改名單時盤面跟著變；沒改就維持這一輪的樣子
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
      linkOf={linkOf}
      setup={{
        open: hydrated && open,
        started,
        panel: <SetupPanel {...panel} />,
        onClose: resume,
        play: {
          phoneRow: true,
          onSettings: () => !wheel.spinning && show(),
          sound,
          onSound: setSound,
          onRestart: wheel.restoreAll,
          restart: { title: "要全部放回嗎？", description: "抽過的都放回轉盤，抽籤紀錄清空。", cancel: "繼續抽", confirm: "全部放回" },
          onExit: () => {
            wheel.restoreAll();
            setup.leave();
          },
          leave: { title: "要離開轉盤嗎？", description: "抽籤紀錄會清空，名單會留著。", cancel: "繼續抽" },
        },
      }}
    >
      {!hydrated ? before : (
        <DrawStage
          Scene={Scene}
          view="wheel"
          started={started}
          wheel={view}
          frame={
            started
              ? "inset-x-0 top-44 bottom-32 md:top-32 md:bottom-3"
              : SETUP_FRAME
          }
          onTap={(key) => key === "wheel" && spin()}
        >
          {(flat) =>
            started && (
              <>
                {/* 抽到的結果在指針上方，下一次轉才拿掉 */}
                <div
                  className="pointer-events-none absolute inset-x-4 top-[calc(env(safe-area-inset-top)+4rem)] flex flex-col items-center text-center md:inset-x-68 md:top-4"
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
                  <div className="absolute inset-x-4 top-44 bottom-32 grid place-items-center md:top-36 md:bottom-6">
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
