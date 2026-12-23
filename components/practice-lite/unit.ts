// 教學單元自己引擎的主執行緒這一側（會打進 <head> 的啟動程式，保持很小）：八頁的版面都是 PracticeStage，只差場景檔
import { savedTheme } from "@/components/home/theme-key";
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit, type LiteName } from "@/lib/gl/lite-unit";

/** 畫布鋪滿寬、高是 svh（預設至少 32rem）；鏡頭框照舞台設定頁那一塊的留白（預設是 PracticeStage 的），React 起來量到的要一樣，鏡頭才不會跳 */
export function setupView({ bottom = 9, minHeight = 32 } = {}) {
  const rem = 16, screen = screenSize(), { width } = screen, height = Math.max(screen.height, minHeight * rem);
  const insets = width >= 768 ? { top: 6 * rem, right: Math.min(560, Math.max(352, width * 0.42)) + 2 * rem, bottom: bottom * rem, left: rem } : { top: 0, right: 0, bottom: 0, left: 0 };
  return { width, height, dpr: devicePixelRatio || 1, insets };
}

export const practiceUnit = (name: LiteName, url: string, size: number, place: () => ReturnType<typeof setupView> = () => setupView()) =>
  ({ name, scene: { url, size }, view: place, init: () => ({ theme: savedTheme(), origin: location.origin }) }) satisfies Parameters<typeof defineLiteUnit>[0];
