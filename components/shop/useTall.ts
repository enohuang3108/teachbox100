import { UNMEASURED, type Insets } from "@/lib/hooks/useInsets";
import { useLayoutEffect, useRef, useState } from "react";

/** 讓給攤子的那一塊是不是直的（手機）；跟引擎挑 shots.tall 同一個條件，攤子才會跟著換擺法。還沒量到是 null */
export function useTall(insets: Insets) {
  const ref = useRef<HTMLDivElement>(null);
  const [[width, height], setSize] = useState([0, 0]);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSize([element.clientWidth, element.clientHeight]);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const { top, right, bottom, left } = insets;
  return [ref, insets === UNMEASURED || !width ? null : height - top - bottom > width - left - right] as const;
}
