/**
 * 全站底層：素的暖白紙。
 * fixed 而非 absolute — 長頁面捲到下半部時背景才不會斷掉。
 */
export function Background() {
  return <div aria-hidden className="bg-paper fixed inset-0 -z-20" />;
}
