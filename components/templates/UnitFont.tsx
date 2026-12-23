import "./generated/unit-text.css";

/**
 * 單元頁的小字型（scripts/unit-fonts.py）：首屏的字用 font-display: block，字型到之前文字先不顯示，不會先用系統字再跳。
 * 只放在單元頁與分類頁；首頁有自己的一套（components/home/generated/home-text.css）。
 * 不 preload：preload 這個 block 字型時，白板條件（HTTP/2）第一次上畫面約 0.72 秒，拿掉約 0.38 秒，文字反而早出現
 * （字型晚約 0.13 秒到，但不用等第一格）。為什麼 preload 會拖住第一格還沒確認，數字在 docs/seo/history.md。
 * 元件留著，是為了讓頁面只在這裡引入字型的 CSS
 */
export function UnitFont() {
  return null;
}
