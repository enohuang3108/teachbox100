import type { ClockPeriod } from "@/lib/clock/game";

/** 設定頁擺的時間：都在白天，標題後面不會是一片夜色 */
export const DEMO: Record<ClockPeriod, { hour: number; minute: number; second: number }> = {
  am: { hour: 10, minute: 10, second: 0 },
  pm: { hour: 14, minute: 50, second: 0 },
  random: { hour: 8, minute: 20, second: 0 },
};
/** 時鐘頁一打開的樣子：3D 在頁面接上之前先照這個擺 */
export const clockOpening = () => ({ hour: DEMO.am.hour, minute: DEMO.am.minute, minutes: true, dragging: false });
