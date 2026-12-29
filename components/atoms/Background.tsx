/**
 * 全站底層：素的底色：單元頁是暖白紙，其他頁是米白（styles/globals.css 的 --page）。
 * fixed 而非 absolute — 長頁面捲到下半部時背景才不會斷掉。
 */
export function Background() {
  return <div aria-hidden className="fixed bg-(--page) inset-0 -z-20" />;
}
