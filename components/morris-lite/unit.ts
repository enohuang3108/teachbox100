// 圈叉搶答的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

/** 設定頁的鏡頭框跟 MorrisStage 的 frame 一樣 */
export const morris = defineLiteUnit({ name: "morris", scene: { url: SCENE, size: SCENE_SIZE }, view: setupPageView });
