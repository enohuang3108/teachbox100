import { UNIT_FIRST_FONT } from "./generated/unit-font";
import "./generated/unit-text.css";

/**
 * 單元頁的小字型（scripts/unit-fonts.py）：首屏的字先 preload，第一個畫面就是圓體、不會先用系統字再跳。
 * 只放在單元頁與分類頁；首頁有自己的一套（components/home/generated/home-text.css）。
 * 用 <link> 不用 react-dom 的 preload()：單元頁是 client component，preload() 在那裡 SSR 不會輸出；React 會把 <link> 搬進 head。
 * 這個字型是 font-display: block，收齊之前整頁不會第一次上畫面：fetchPriority high 讓它在 HTTP/2 上排在 JS 前面（本機 next start 是 HTTP/1.1，量不出差別）
 */
export function UnitFont() {
  return <link rel="preload" href={UNIT_FIRST_FONT} as="font" type="font/woff2" crossOrigin="anonymous" fetchPriority="high" />;
}
