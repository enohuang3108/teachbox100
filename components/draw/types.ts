import type { DiceMode } from "@/lib/dice/game";
import type { IchibanPrize } from "@/lib/ichiban/prizes";
import type { Ladder } from "@/lib/ladder/game";

/** 島上的五種工具 */
export type ToolKey = "wheel" | "gacha" | "ladder" | "ichiban" | "dice";
/** started 是放下石頭的人，done 是已經揭曉的人 */
export type LadderView = { ladder: Ladder; started: number[]; done: number[]; focus: number | null };
/** total 是整套幾張，slots 是還在台上的編號，chosen 是拿下來的是 slots 裡第幾張 */
export type IchibanView = { total: number; slots: number[]; chosen: number | null; prize: IchibanPrize | null };
/** roll 是擲出來的點數，換了新的 id 就滾一次；還沒擲是 null */
export type DiceView = { count: number; mode: DiceMode; faces: string[]; roll: { id: number; values: number[] } | null };
/** 抽一顆的階段：等人轉 → 轉旋鈕掉出來 → 等人打開 → 掀蓋攤開紙籤 → 看結果 */
export type GachaPhase = "ready" | "rolling" | "waiting" | "opening" | "revealed";
export type WheelView = { labels: string[]; rotation: number; spinMs: number };
export type GachaView = { count: number; total: number; phase: GachaPhase; label: string };
