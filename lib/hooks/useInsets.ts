import { useEffect, useRef, useState } from "react";

/** 畫布四邊被頂列、設定卡、題目框蓋住多少（px） */
export type Insets = { top: number; right: number; bottom: number; left: number };

/** 量出鏡頭要框的那一塊離畫布四邊多遠 */
export function useInsets() {
  const ref = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState<Insets>({ top: 0, right: 0, bottom: 0, left: 0 });
  useEffect(() => {
    const element = ref.current;
    const host = element?.offsetParent;
    if (!element || !host) return;
    const observer = new ResizeObserver(() => {
      const { offsetTop: top, offsetLeft: left } = element;
      setInsets({
        top,
        left,
        right: host.clientWidth - left - element.offsetWidth,
        bottom: host.clientHeight - top - element.offsetHeight,
      });
    });
    observer.observe(element);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);
  return [ref, insets] as const;
}
