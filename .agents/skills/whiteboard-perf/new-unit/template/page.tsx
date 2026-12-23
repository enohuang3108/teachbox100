"use client";

import { useState } from "react";
import __Pascal__Lite, { __Pascal__Canvas } from "@/components/__unit__-lite/__Pascal__Lite";

/** 被頂列、按鈕蓋住的邊；真的頁面用 useInsets() 量。要固定同一個物件，每次 render 給新的會一直重送 */
const INSETS = { top: 80, right: 0, bottom: 80, left: 0 };

// 只驗證 3D 有接上。接著照 unit-page skill 換成 <__Pascal__Page Scene={__Pascal__Lite} canvas={(started) => <__Pascal__Canvas started={started} />} />，
// onFail 換平面版
export default function Page() {
  const [hops, setHops] = useState(0);
  return (
    <main className="relative min-h-svh">
      <__Pascal__Canvas started />
      <__Pascal__Lite hops={hops} insets={INSETS} />
      <button type="button" className="absolute bottom-6 left-6" onClick={() => setHops(hops + 1)}>跳一下</button>
    </main>
  );
}
