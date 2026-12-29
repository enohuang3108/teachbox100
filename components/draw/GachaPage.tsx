"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { DrawControls } from "./DrawControls";
import { DrawStage, SETUP_FRAME } from "./DrawStage";
import { readRound, useKeepRound, useSetupRound } from "./useSetupRound";
import type { DrawVersion, GachaPhase } from "./types";
import { SetupPanel } from "@/components/gacha/SetupPanel";
import { useGacha } from "@/components/gacha/useGacha";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { parseEntries } from "@/lib/gacha/game";
import { useGachaStore } from "@/lib/gacha/store";
import { loadSounds } from "@/lib/hooks/useSound";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { cn } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react";

const pageInfo: PageWithKey = { ...pages.gacha, key: "gacha" };

/** 右下主鈕：同一顆一路按下去 */
const ACTION: Record<GachaPhase, string> = {
  ready: "轉扭蛋",
  rolling: "轉扭蛋",
  waiting: "打開",
  opening: "打開",
  revealed: "繼續抽",
};

export function GachaPage({ Scene, before, linkOf }: DrawVersion) {
  // persist 要等 client 才有資料；說明與 FAQ 照常 SSR，只擋扭蛋機本體
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const { text, putBack, sound, setSound } = useGachaStore();
  const setup = useSetupRound({ text, putBack }, useGachaStore.setState, () => {
    if (sound) loadSounds("gacha-turn", "gacha-drop", "gacha-open");
    gacha.restoreAll();
  });
  const { open, show, started, round, changed, resume, panel } = setup;
  useSharedSetup("gacha", (setup) => {
    useGachaStore.setState(setup);
    show();
  }, {
    losing: () => (readRound<{ progress: unknown[] }>("gacha")?.progress.length ? "抽過的紀錄" : null),
    leave: setup.leave,
  });
  const entries = useMemo(() => parseEntries(round.text), [round.text]);
  const gacha = useGacha(entries, round.putBack, sound);
  useKeepRound("gacha", setup, gacha.picked, gacha.load);
  const { phase, label } = gacha;

  const draft = parseEntries(text).length;
  // 打字時機器裡的扭蛋跟著變多變少；沒改就維持這一輪的樣子
  const view = changed
    ? { count: draft, total: draft, phase: "ready" as const, label: "" }
    : { count: gacha.remaining, total: entries.length, phase, label };
  const blocked = gacha.exhausted || phase === "rolling" || phase === "opening" || open;
  const advance = () => {
    if (!blocked) gacha.advance();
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
          onSettings: show,
          sound,
          onSound: setSound,
          onRestart: gacha.restoreAll,
          restart: { title: "要全部放回嗎？", description: "抽過的扭蛋都放回機器，抽籤紀錄清空。", cancel: "繼續抽", confirm: "全部放回" },
          onExit: () => {
            gacha.restoreAll();
            setup.leave();
          },
          leave: { title: "要離開扭蛋機嗎？", description: "抽籤紀錄會清空，名單會留著。", cancel: "繼續抽" },
        },
      }}
    >
      {!hydrated ? before : (
        <DrawStage
          Scene={Scene}
          view="gacha"
          started={started}
          gacha={view}
          frame={
            started ? "inset-x-0 top-16 bottom-32 md:top-4 md:bottom-2" : SETUP_FRAME
          }
          // 點機器就轉；掉出來之後點畫面任何地方都算打開、繼續抽
          onTap={(key) => (key === "gacha" || phase !== "ready") && advance()}
        >
          {(flat) =>
            started && (
              <>
                {/* 結果寫在 3D 紙籤上；這裡給讀螢幕器，畫不出 3D 時就直接看這個 */}
                <div
                  aria-live="polite"
                  className={cn(flat ? "absolute inset-0 grid place-items-center p-6 text-center" : "sr-only")}
                >
                  {phase === "revealed" && (
                    <output data-testid="gacha-result" className="text-hero text-ink break-all">
                      {label}
                    </output>
                  )}
                </div>
                <DrawControls
                  records={gacha.history}
                  left={round.putBack ? undefined : entries.length - gacha.history.length}
                  total={entries.length}
                  unit="顆"
                  recordOpen={false}
                  action={{ label: ACTION[phase], onClick: advance, disabled: blocked }}
                  exhausted={gacha.exhausted}
                  onRestore={gacha.restoreAll}
                />
              </>
            )
          }
        </DrawStage>
      )}
    </PageTemplate>
  );
}
