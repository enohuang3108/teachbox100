"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useInsets, type Insets } from "@/lib/hooks/useInsets";
import { useDiceStore } from "@/lib/dice/store";
import { useLadderStore } from "@/lib/ladder/store";
import { parseEntries } from "@/lib/wheel/game";
import { useGachaStore } from "@/lib/gacha/store";
import { useWheelStore } from "@/lib/wheel/store";
import { cn } from "@/lib/utils";
import { useIchibanStore } from "@/lib/ichiban/store";
import { prizeTotal } from "@/lib/ichiban/prizes";
import type { MotionValue } from "motion/react";
import type { GachaView, IchibanView, LadderView, ToolKey, WheelView } from "./types";

// three.js 只在瀏覽器跑；不能進 SSR，否則 build 會在別的頁面噴錯
const DrawScene = dynamic(() => import("./DrawScene"), { ssr: false });

/**
 * 抽籤島的舞台：場景鋪滿螢幕，children 疊在上面。
 * 沒在玩的工具照老師存的設定擺著。只能在 hydrate 之後掛上（名單存在瀏覽器裡）。
 */
export function DrawStage({
  view,
  started = false,
  wheel,
  gacha,
  ladder,
  ichiban,
  peel,
  lifted = null,
  onTicket,
  plain = false,
  hole,
  frame = "inset-0",
  tags,
  onTap,
  onFail,
  children,
}: {
  view: "island" | ToolKey;
  started?: boolean;
  wheel?: WheelView;
  gacha?: GachaView;
  ladder?: LadderView;
  ichiban?: IchibanView;
  /** 拿下來的那張籤撕開幾成 */
  peel?: MotionValue<number>;
  /** 鍵盤移到第幾張籤 */
  lifted?: number | null;
  /** 點了攤子上第幾張籤 */
  onTicket?: (index: number) => void;
  /** 這次不用 3D（例如手機擠不下那麼多條溝槽） */
  plain?: boolean;
  /** 直接給鏡頭要框的範圍，取代 frame */
  hole?: Insets | null;
  /** 鏡頭要框進去的範圍 */
  frame?: string;
  tags?: Partial<Record<ToolKey, HTMLElement | null>>;
  onTap?: (key: ToolKey | null) => void;
  onFail?: () => void;
  /** flat：畫不出 3D，要自己給替代畫面 */
  children?: (flat: boolean) => React.ReactNode;
}) {
  const [failed, setFlat] = useState(false);
  const flat = failed || plain;
  const [box, insets] = useInsets();
  const wheelText = useWheelStore((s) => s.text);
  const gachaText = useGachaStore((s) => s.text);
  const idleWheel = useMemo(() => ({ labels: parseEntries(wheelText), rotation: 0, spinMs: 0 }), [wheelText]);
  const balls = parseEntries(gachaText).length;
  const players = useLadderStore((s) => parseEntries(s.names).length);
  const prizes = useIchibanStore((s) => s.prizes);
  const slots = useIchibanStore((s) => s.slots);
  const idleBoard = useMemo(() => ({ total: prizeTotal(prizes), slots, chosen: null, prize: null }), [prizes, slots]);
  const { count, mode, faces } = useDiceStore();
  const props = useMemo(() => ({ players, count, mode, faces }), [players, count, mode, faces]);

  return (
    // 手機排在頂列下面，設定時只有設定卡，場景先藏著準備
    <div
      data-draw-stage
      className={cn(
        "relative overflow-clip",
        view === "island" ? "h-full" : "h-[calc(100svh-5rem)] md:h-svh [#game-stage:fullscreen_&]:h-dvh",
        view !== "island" && !started && "max-md:hidden",
      )}
    >
      {!flat && (
        <DrawScene
          view={view}
          started={started}
          wheel={wheel ?? idleWheel}
          gacha={gacha ?? { count: balls, total: balls, phase: "ready", label: "" }}
          props={props}
          ladder={ladder}
          ichiban={ichiban ?? idleBoard}
          peel={peel}
          lifted={lifted}
          onTicket={onTicket}
          insets={hole ?? insets}
          tags={tags}
          onTap={onTap}
          onFail={() => {
            setFlat(true);
            onFail?.();
          }}
        />
      )}
      <div ref={box} aria-hidden className={cn("pointer-events-none absolute", frame)} />
      {children?.(flat)}
    </div>
  );
}

/** 設定卡開著、還沒開始時的取景：扣掉頂列、設定卡與左下標題 */
export const SETUP_FRAME = "inset-0 md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-44";

/** 開始後換成自己畫面的單元（骰子）：讓出浮著的頂列，內容置中 */
export const PLAY_AREA =
  "animate-in fade-in-0 mx-auto flex min-h-[calc(100svh-5rem)] w-full flex-col justify-center px-4 pb-4 duration-500 md:min-h-svh md:px-8 md:pt-20 [#game-stage:fullscreen_&]:min-h-0 [#game-stage:fullscreen_&]:p-0";
