import { practiceUnit } from "@/components/practice-lite/unit";
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

/** 跟 CoinHubPage 的兩種版面同一套尺寸：橫的大螢幕整頁都是場景，其他是上面一條（62vw 加頂列的 4.5rem，最多 75svh）。條件同 styles/globals.css 的 park */
function hubView() {
  const { width, height } = screenSize(), park = width >= 768 && height >= 480 && width >= height;
  return { width, height: park ? height : Math.min(width * 0.62 + 72, height * 0.75), dpr: devicePixelRatio || 1, insets: park ? { top: 80, right: 0, bottom: 24, left: 0 } : { top: 72, right: 0, bottom: 0, left: 0 } };
}

export const coinHub = defineLiteUnit(practiceUnit("coin-hub", SCENE, SCENE_SIZE, hubView));
