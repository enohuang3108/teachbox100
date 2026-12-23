// 勇者大冒險的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小
import type { QuestView } from "@/components/quest/QuestStage";
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

/** worker 第一格要畫的：設定頁的山谷、等「開始挑戰」的巡覽，或重新整理回到的那一隻 */
export interface FirstView { view: "tour" | "ready" | "game"; state: QuestView }

const saved = (storage: Storage, key: string) => JSON.parse(storage.getItem(key) ?? "null") as { state?: Record<string, unknown>; version?: number } | null;

/** 選了幾關、進行中的那一局，都要等 React 才讀得到：先從存檔拿（lib/quest/store.ts，格式由 app/quiz/quest/unit.test.ts 檢查） */
export function firstView(): FirstView {
  let monsters = 3, view: FirstView["view"] = "tour";
  try {
    if (Number(saved(localStorage, "quest-game")?.state?.monsters) > 4.5) monsters = 6;
  } catch {}
  try {
    const p = saved(sessionStorage, "quest-progress"), run = p?.state?.run as (QuestView & { stage: number }) | null;
    // 舊長路線是 5 關：lib/quest/store.ts 的 migrateProgress
    const old = !p?.version && run?.monsters === 5;
    if (run) return { view: "game", state: viewOf(old ? { ...run, monsters: 6, stage: run.stage > 0 ? run.stage + 1 : 0 } : run) };
    if (p?.state?.setup) view = "ready";
  } catch {}
  return { view, state: { monsters, stage: 0, hp: 2, shield: true, weapon: null, feedback: null, result: null } };
}
/** 3D 用得到的欄位：題目、題庫的進度不用送 */
export const viewOf = ({ monsters, stage, hp, shield, weapon, feedback, result }: QuestView): QuestView => ({ monsters, stage, hp, shield, weapon, feedback, result });

/** 設定頁的鏡頭框跟 QuestGame 的 frame 一樣；重新整理回到這一局時是遊玩的框，題目框的高度先估一個 */
function view() {
  const v = setupPageView(), { view } = firstView();
  if (view === "tour") return v;
  return v.width >= 768
    ? { ...v, insets: { top: 24, right: 64, bottom: view === "game" ? 200 : 0, left: 64 } }
    : { ...v, height: Math.min(544, screenSize().height * 0.62), insets: { top: 80, right: 0, bottom: 0, left: 0 } };
}

export const quest = defineLiteUnit({ name: "quest", scene: { url: SCENE, size: SCENE_SIZE }, view, init: () => ({ first: firstView() }) });
