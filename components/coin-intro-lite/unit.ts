// 認識新臺幣的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小。
// 沒有場景檔：牆、畫框、展台、燈與人的形狀都在 worker 裡做（models.ts、people.ts），季節配色只是換顏色
import { savedTheme } from "@/components/home/theme-key";
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit } from "@/lib/gl/lite-unit";

/** 舞台跟 MoneyGallery 的外框一樣：鋪滿寬、高是 svh（至少 32rem）；鏡頭框是它的 zone（沒開說明卡時的邊距），React 起來量到的要一樣，鏡頭才不會跳 */
function view() {
  const screen = screenSize(), { width } = screen, height = Math.max(screen.height, 512), side = width >= 768 ? 76 : 8;
  return { width, height, dpr: devicePixelRatio || 1, insets: { top: width > screen.height ? 88 : 112, right: side, bottom: 64, left: side } };
}

export const coinIntro = defineLiteUnit({ name: "coin-intro", view, init: () => ({ theme: savedTheme(), origin: location.origin }) });
