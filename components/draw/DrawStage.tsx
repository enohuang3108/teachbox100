"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, type ComponentType } from "react";
import { useInsets } from "@/lib/hooks/useInsets";
import { useDiceStore } from "@/lib/dice/store";
import { useLadderStore } from "@/lib/ladder/store";
import { parseEntries } from "@/lib/wheel/game";
import { useGachaStore } from "@/lib/gacha/store";
import { useWheelStore } from "@/lib/wheel/store";
import { cn } from "@/lib/utils";
import { useIchibanStore } from "@/lib/ichiban/store";
import { prizeTotal } from "@/lib/ichiban/prizes";
import type { MotionValue } from "motion/react";
import type { DiceView, GachaView, IchibanView, LadderView, SceneProps, ToolKey, WheelView } from "./types";

// three.js 只在瀏覽器跑；不能進 SSR，否則 build 會在別的頁面噴錯
// 不像其他單元提早抓 3D：抽籤島的程式大，提早到會在 hydrate 時執行，白板上量起來反而慢（2026-12-21 A/B）
const DrawScene = dynamic(() => import("./DrawScene"), { ssr: false });

/** 舞台的外框 */
export const stageBox = (view: "island" | ToolKey, started: boolean) =>
  cn(
    "relative overflow-clip",
    view === "island" ? "h-full" : "h-[calc(100svh-5rem)] md:h-svh [#game-stage:fullscreen_&]:h-dvh",
    view !== "island" && !started && "max-md:hidden",
  );

/**
 * 抽籤島的舞台：場景鋪滿螢幕，children 疊在上面。
 * 沒在玩的工具照老師存的設定擺著。只能在 hydrate 之後掛上（名單存在瀏覽器裡）。
 */
export function DrawStage({
  Scene = DrawScene,
  view,
  started = false,
  wheel,
  gacha,
  dice,
  ladder,
  pull,
  lever,
  ichiban,
  peel,
  lifted = null,
  onTicket,
  onLand,
  frame = "inset-0",
  tags,
  onTap,
  onFail,
  children,
}: {
  Scene?: ComponentType<SceneProps>;
  view: "island" | ToolKey;
  started?: boolean;
  wheel?: WheelView;
  gacha?: GachaView;
  dice?: DiceView;
  ladder?: LadderView;
  /** 爬格子的彈簧被手拉了幾成，放開是 0 */
  pull?: MotionValue<number>;
  /** 疊在彈簧上的把手，場景會把它擺到拉桿的位置 */
  lever?: HTMLElement | null;
  ichiban?: IchibanView;
  /** 拿下來的那張籤撕開幾成 */
  peel?: MotionValue<number>;
  /** 鍵盤移到第幾張籤 */
  lifted?: number | null;
  /** 點了攤子上第幾張籤 */
  onTicket?: (index: number) => void;
  /** 爬格子第幾個人的彈珠到底了 */
  onLand?: (player: number) => void;
  /** 鏡頭要框進去的範圍 */
  frame?: string;
  tags?: Partial<Record<ToolKey, HTMLElement | null>>;
  onTap?: (key: ToolKey | null) => void;
  onFail?: () => void;
  /** flat：畫不出 3D，要自己給替代畫面 */
  children?: (flat: boolean) => React.ReactNode;
}) {
  const [flat, setFlat] = useState(false);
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
  const idleDice = useMemo(() => ({ count, mode, faces, roll: null }), [count, mode, faces]);

  return (
    // 手機排在頂列下面，設定時只有設定卡，場景先藏著準備
    <div
      data-draw-stage
      className={stageBox(view, started)}
    >
      {!flat && (
        <Scene
          view={view}
          started={started}
          wheel={wheel ?? idleWheel}
          gacha={gacha ?? { count: balls, total: balls, phase: "ready", label: "" }}
          dice={dice ?? idleDice}
          players={players}
          ladder={ladder}
          pull={pull}
          lever={lever}
          ichiban={ichiban ?? idleBoard}
          peel={peel}
          lifted={lifted}
          onTicket={onTicket}
          onLand={onLand}
          insets={insets}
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
