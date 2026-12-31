import { settle } from "@/lib/page-settled";

/** three.js 引擎好了（或確定畫不出來）後呼叫：等真的畫出第一格，標上 data-drawn，背景下載才開始（lib/page-settled.ts） */
export async function revealStage(canvas: HTMLElement) {
  await painted();
  canvas.dataset.drawn = "";
  settle();
}

/** 等這一格真的畫出來、換頁的淡入也結束 */
async function painted() {
  await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)));
  const fading = document
    .getAnimations()
    .filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith("::view-transition"));
  await Promise.allSettled(fading.map((a) => a.finished));
}
