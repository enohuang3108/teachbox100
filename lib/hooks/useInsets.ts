import { useEffect, useState } from "react";

/** 畫布四邊被頂列、設定卡、題目框蓋住多少（px） */
export type Insets = { top: number; right: number; bottom: number; left: number };

/** 還沒量到時給的值：四個 0 是「不知道」，不是真的 0；自己的引擎靠它分辨（lib/gl/use-lite-engine.ts） */
export const UNMEASURED: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** 量出鏡頭要框的那一塊離畫布四邊多遠。回傳的是 callback ref：那一塊晚一點才掛上（等 hydrate、開始遊戲）也量得到 */
export function useInsets() {
  const [element, ref] = useState<HTMLDivElement | null>(null);
  const [insets, setInsets] = useState(UNMEASURED);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(() => {
      // 手機的設定頁把場景藏起來，這時沒有 offsetParent；顯示出來會再量一次
      const host = element.offsetParent;
      if (!host) return;
      const { offsetTop: top, offsetLeft: left } = element;
      setInsets({
        top,
        left,
        right: host.clientWidth - left - element.offsetWidth,
        bottom: host.clientHeight - top - element.offsetHeight,
      });
    });
    observer.observe(element);
    if (element.parentElement) observer.observe(element.parentElement);
    return () => observer.disconnect();
  }, [element]);
  return [ref, insets] as const;
}

/** 桌機題目框浮在場景下緣時量它的高度，交給鏡頭讓開；手機題目框排在場景下面，不用讓（回 0） */
export function useLaneInset() {
  const [element, ref] = useState<HTMLDivElement | null>(null);
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (!element) return;
    const measure = () => setInset(getComputedStyle(element).position === "absolute" ? element.offsetHeight : 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  // 題目框收掉（例如結果畫面）就不用讓
  return [ref, element ? inset : 0] as const;
}
