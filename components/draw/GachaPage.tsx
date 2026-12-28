"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { DrawControls } from "./DrawControls";
import { DrawStage, SETUP_FRAME } from "./DrawStage";
import { useSetupRound } from "./useSetupRound";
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
  const { open, show, started, round, changed, resume, panel } = useSetupRound({ text, putBack }, useGachaStore.setState, () => {
    if (sound) loadSounds("gacha-drop", "gacha-open");
    gacha.restoreAll();
  });
  useSharedSetup("gacha", (setup) => {
    useGachaStore.setState(setup);
    show();
  });
  const entries = useMemo(() => parseEntries(round.text), [round.text]);
  const gacha = useGacha(entries, round.putBack, sound);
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
      setup={{ open: hydrated && open, started, panel: <SetupPanel {...panel} />, onClose: resume }}
      actions={{
        onSettings: () => show(),
        sound: { on: sound, onToggle: setSound },
        reset: { label: "全部放回", onClick: gacha.restoreAll },
      }}
    >
      {!hydrated ? before : (
        <DrawStage
          Scene={Scene}
          view="gacha"
          started={started}
          gacha={view}
          frame={
            started ? "inset-x-0 top-2 bottom-32 md:top-20 md:bottom-2 [#game-stage:fullscreen_&]:top-2" : SETUP_FRAME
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
