import type { IchibanPrize } from "@/lib/ichiban/prizes";
import type { Ladder } from "@/lib/ladder/game";
import type { DiceView } from "@/lib/draw/dice-tray";
import type { Insets } from "@/lib/hooks/useInsets";
import type { MotionValue } from "motion/react";
import type { ComponentType, ReactNode } from "react";

/** 島上的五種工具 */
export type ToolKey = "wheel" | "gacha" | "ladder" | "ichiban" | "dice";
/** labels 是每塊木牌上的結果，還沒打開的是 null；loaded 是幾顆彈珠已經進到排隊的管子；started 是發射彈珠的人，done 是已經到底的人 */
export type LadderView = { ladder: Ladder; labels: (string | null)[]; loaded: number; started: number[]; done: number[]; focus: number | null };
/** total 是整套幾張，slots 是還在台上的編號，chosen 是拿下來的是 slots 裡第幾張 */
export type IchibanView = { total: number; slots: number[]; chosen: number | null; prize: IchibanPrize | null };
/** roll 是擲出來的點數，換了新的 id 就滾一次；還沒擲是 null */
export type { DiceView } from "@/lib/draw/dice-tray";
/** 抽一顆的階段：等人轉 → 轉旋鈕掉出來 → 等人打開 → 掀蓋攤開紙籤 → 看結果 */
export type GachaPhase = "ready" | "rolling" | "waiting" | "opening" | "revealed";
export type WheelView = { labels: string[]; rotation: number; spinMs: number };
export type GachaView = { count: number; total: number; phase: GachaPhase; label: string };

/** 畫場景的元件：three.js 版是 DrawScene.tsx，自己引擎的版本是 components/draw-lite/DrawLiteScene.tsx */
export interface SceneProps {
  view: "island" | ToolKey;
  started: boolean;
  wheel: WheelView;
  gacha: GachaView;
  dice: DiceView;
  /** 爬格子沒在玩時擺幾個人 */
  players: number;
  ladder?: LadderView;
  pull?: MotionValue<number>;
  lever?: HTMLElement | null;
  ichiban: IchibanView;
  peel?: MotionValue<number>;
  lifted: number | null;
  onTicket?: (index: number) => void;
  onLand?: (player: number) => void;
  insets: Insets;
  /** 名牌元素，跟著機器在畫面上的位置走 */
  tags?: Partial<Record<ToolKey, HTMLElement | null>>;
  /** null 是點在機器以外的地方 */
  onTap?: (key: ToolKey | null) => void;
  /** 沒有 WebGL，或顯示卡中途收走 */
  onFail: () => void;
}
/** 六頁的主體兩版共用（自己的引擎、開發用的 three.js 版），差在這裡；由路由傳進來 */
export interface DrawVersion {
  Scene: ComponentType<SceneProps>;
  /** hydrate 之前先放的（自己引擎的畫布，伺服器 HTML 就有） */
  before?: ReactNode;
  /** 開發用的 three.js 版（/three/draw）：頁面上的連結換成那一版的網址 */
  linkOf?: (path: string) => string;
}
