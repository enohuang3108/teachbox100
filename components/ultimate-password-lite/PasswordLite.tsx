"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { numberFont } from "@/components/ultimate-password/layout";
import type { SceneProps } from "@/components/ultimate-password/PasswordStage";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { cn } from "@/lib/utils";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { password } from "./unit";

/** worker 投影好的一批洞：每個按鈕左上角的位置（x、y 輪流）、邊長 */
interface Placed { low: number; count: number; size: number; xy: Float32Array }

/**
 * PasswordScene（three.js）的替身，props 一樣，但不畫自己的畫布：接手 PasswordLiteCanvas 已經交給 worker 的那個，
 * 盤面、鏡頭、大小都用訊息告訴 worker。洞的按鈕還是 PasswordStage 的 DOM：worker 鏡頭一動就把整批位置傳回來，這裡擺上去。
 */
export default function PasswordLite({ view, board, insets, buttons, flat, onFail }: SceneProps) {
  const placed = useRef<Placed | null>(null);
  const latest = useRef(board);
  latest.current = board;

  const frame = useRef(0);

  const put = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const { low, high, rangeLow, rangeHigh } = latest.current, p = placed.current;
    const ready = p && p.low === low && p.count === high - low + 1 ? p : null, font = ready && numberFont(ready.size, rangeLow, rangeHigh);
    // 324 個洞逐個寫大小與字級，一次要十幾 ms：大小寫在外框的變數，每個按鈕平常只改位置
    const group = buttons.current?.find(Boolean)?.parentElement;
    if (ready && font) {
      group?.style.setProperty("--hole", `${ready.size}px`);
      group?.style.setProperty("--hole-font", font(rangeLow));
    }
    buttons.current?.forEach((el, i) => {
      if (!el || el.hidden) return;
      // 剛開始、剛換洞數：位置還沒傳回來，先藏著，不然整疊在左上角閃一下
      const visibility = ready ? "" : "hidden";
      if (el.style.visibility !== visibility) el.style.visibility = visibility;
      if (!ready || !font) return;
      el.style.transform = `translate(${ready.xy[i * 2]}px,${ready.xy[i * 2 + 1]}px)`;
      if (!el.style.width) el.style.width = el.style.height = "var(--hole)";
      const size = font(low + i) === "0px" ? "0px" : "var(--hole-font)";
      if (el.style.fontSize !== size) el.style.fontSize = size;
    });
  };
  const state = useLiteEngine(password, WORKER_SRC, insets, {
    onFail,
    onMessage: (data) => {
      if (data.type !== "holes") return;
      placed.current = data as unknown as Placed;
      // worker 送得比畫面更新快時，一格只擺最後一批
      frame.current ||= requestAnimationFrame(put);
    },
  });

  useLayoutEffect(() => {
    if (view === "tour") placed.current = null;
    if (!flat) put();
  }, [view, board, flat]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  // 掛上時也會跑：接上 worker 的當下補送現在的盤面與鏡頭
  useEffect(() => state.current?.worker.postMessage({ type: "board", board }), [state, board]);
  // 手機的設定頁不顯示石台：開始時鏡頭直接就位，不從看不到的那個角度飛過來（three.js 版也是）
  const seen = useRef(false);
  useEffect(() => {
    state.current?.worker.postMessage({ type: "view", view, cut: !seen.current });
    seen.current = (document.getElementById(password.canvasId)?.clientWidth ?? 0) > 1;
  }, [state, view]);
  // 換成平面按鈕：畫布在舞台外面，自己藏起來
  useLayoutEffect(() => {
    const canvas = document.getElementById(password.canvasId);
    if (canvas) canvas.style.visibility = flat ? "hidden" : "";
  }, [flat]);

  return null;
}

/** 自己引擎的畫布：位置跟 UltimatePasswordGame 的石台區一樣（桌機鋪滿 svh、手機遊玩時是上面一塊，設定頁只有設定卡） */
export function PasswordLiteCanvas({ started = false }: { started?: boolean }) {
  return (
    <LiteCanvas
      unit={password}
      bootUrl={BOOT_URL}
      workerSrc={WORKER_SRC}
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh min-h-[32rem] max-md:h-[min(34rem,62svh)] max-md:min-h-0", !started && "max-md:hidden")}
    />
  );
}
