import { useEffect } from "react";

/**
 * 送到 Umami 的使用紀錄，用來分辨「點進來看看」和「真的拿去上課」。
 * 只送單元與數字，不送姓名、隊名、題目。正式站以外 Umami 自己會擋（app/layout.tsx 的 data-domains）。
 */
interface Events {
  /** 按下開始 */
  "unit-start": { unit: string };
  /** 玩到結算畫面 */
  "unit-finish": { unit: string };
  /** 開始之後畫面真的開著多久；離開、關掉分頁時送 */
  "unit-time": { unit: string; minutes: number; range: string };
  share: { unit: string };
  "save-bank": { questions: number };
  "save-lesson": { unit: string };
  /** 用代碼加入別人的題庫；代碼不送 */
  "join-bank": { questions: number };
  "save-roster": { names: number };
}

type Umami = { track: (name: string, data: object) => unknown };

export function track<K extends keyof Events>(name: K, data: Events[K]) {
  // 被擋廣告外掛擋掉時沒有 umami，少記一筆就好
  (window as unknown as { umami?: Umami }).umami?.track(name, data);
}

export const timeRange = (minutes: number) =>
  minutes < 1 ? "1 分鐘內" : minutes < 5 ? "1–5 分鐘" : minutes < 15 ? "5–15 分鐘" : "15 分鐘以上";

/** 結算畫面掛上來就是玩完一次 */
export function useFinished(unit: string) {
  useEffect(() => track("unit-finish", { unit }), [unit]);
}

/** 開始與使用時間。切到別的分頁不算在內，老師開著忘記關才不會變成好幾個小時 */
export function useUsage(unit: string, started: boolean) {
  useEffect(() => {
    if (!started) return;
    track("unit-start", { unit });
    let used = 0;
    let since = document.hidden ? null : performance.now();
    const pause = () => {
      if (since !== null) used += performance.now() - since;
      since = null;
    };
    const onVisibility = () => {
      if (document.hidden) pause();
      else since = performance.now();
    };
    const send = () => {
      pause();
      const minutes = Math.round(used / 6000) / 10;
      used = 0;
      if (minutes > 0) track("unit-time", { unit, minutes, range: timeRange(minutes) });
    };
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) since = performance.now();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", send);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", send);
      window.removeEventListener("pageshow", onShow);
      send();
    };
  }, [unit, started]);
}
