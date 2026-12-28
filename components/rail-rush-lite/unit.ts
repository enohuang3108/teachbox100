// 鋪軌大作戰的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小。
// 沒有場景檔：每局的地圖不同，形狀都在 worker 裡照 components/rail-rush/models.ts 做
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { createGame, type Game } from "@/lib/rail-rush/game";

type MapWindow = Window & { __railMap?: Game };
/**
 * 這次進頁的第一張地圖：啟動程式排好就交給 worker 先畫，React 晚一點起來用同一張（useRailGame 的 firstMap），畫面才不會換一張。
 * 兩邊是各自打包的程式，所以放在 window 上；離開頁面時 forgetMap，下次進來是新的地圖。
 */
export const firstMap = () => ((window as MapWindow).__railMap ??= createGame("solo"));
/** 平板加入時局面已經在手上：第一格就畫那張 */
export const setFirstMap = (game: Game) => { (window as MapWindow).__railMap = game; };
export const forgetMap = () => { delete (window as MapWindow).__railMap; };

export const railRush = defineLiteUnit({
  name: "rail-rush",
  // 設定頁的鏡頭框跟 RailStage 的 frame 一樣；舞台是 h-svh、沒有最小高度。手機的設定頁沒有舞台（hidden）
  view: () => ({ ...setupPageView(), height: screenSize().height, hidden: screenSize().width < 768 }),
  cap: 2,
  init: () => ({ game: firstMap() }),
});
