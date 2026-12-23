// 城堡戰的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { CANNON_SCENE, CANNON_SIZE } from "./generated/scene";

/** 設定頁的鏡頭框跟 CannonStage 的 frame 一樣 */
export const cannon = defineLiteUnit({ name: "cannon", scene: { url: CANNON_SCENE, size: CANNON_SIZE }, view: setupPageView, cap: 1.5 });
