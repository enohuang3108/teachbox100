import "./generated/unit-text.css";

/**
 * 單元頁的小字型（scripts/unit-fonts.py）：首屏的字用 font-display: block，字型到之前文字先不顯示，不會先用系統字再跳。
 * 只放在單元頁與分類頁；首頁有自己的一套（components/home/generated/home-text.css）。
 * 不 preload：Chrome 會等 preload 的字型載完才畫第一格，白板條件下第一次上畫面從約 0.3 秒拖到 0.6 秒；
 * 不 preload 字型只晚約 30ms 到（docs/seo/history.md）。元件留著，是為了讓頁面只在這裡引入字型的 CSS
 */
export function UnitFont() {
  return null;
}
