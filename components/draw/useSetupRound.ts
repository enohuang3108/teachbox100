import { useEffect, useRef, useState } from "react";

/**
 * 設定卡與這一輪的關係。draft 是設定卡上現在的內容（存在 store，打字就變），round 是按開始那一刻的那一份。
 * 抽到一半改了要重新開始，或按「不改了，繼續」把 store 還原。
 */
export function useSetupRound<T extends object>(draft: T, restore: (round: NoInfer<T>) => void, onBegin: () => void) {
  const [open, setOpen] = useState(true);
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(draft);
  const latest = useRef(draft);
  latest.current = draft;
  const changed = !started || JSON.stringify(draft) !== JSON.stringify(round);

  const begin = () => {
    setRound(latest.current);
    onBegin();
    setOpen(false);
    setStarted(true);
  };
  const resume = () => {
    restore(round);
    setOpen(false);
  };
  return {
    open,
    /** 離開鈕：回設定頁 */
    leave: () => {
      setStarted(false);
      setOpen(true);
    },
    /** 重整後接回存著的那一輪，不經過設定頁 */
    reopen: (saved: T) => {
      restore(saved);
      setRound(saved);
      setStarted(true);
      setOpen(false);
    },
    show: () => setOpen(true),
    started,
    round,
    changed,
    resume,
    /** 給 SetupPanel 的按鈕 */
    panel: !started
      ? { playing: false, startLabel: "開始", onStart: begin }
      : changed
        ? {
            playing: true,
            startLabel: "重新開始",
            onStart: begin,
            cancel: { label: "不改了，繼續", onClick: resume },
            note: "改了設定，要重新開始",
          }
        : { playing: true, startLabel: "繼續", onStart: resume },
  };
}

export type SetupPanelProps = {
  startLabel: string;
  onStart: () => void;
  cancel?: { label: string; onClick: () => void };
  note?: string;
  /** 抽到一半打開的，不給分享 */
  playing: boolean;
};

const keyOf = (unit: string) => `draw-${unit}`;
export const saveRound = (unit: string, value: unknown) => {
  try {
    if (value === null) sessionStorage.removeItem(keyOf(unit));
    else sessionStorage.setItem(keyOf(unit), JSON.stringify(value));
  } catch { /* 瀏覽器不給存：重整就從頭抽，其他照常 */ }
};
export function readRound<T>(unit: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(keyOf(unit)) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** 抽到一半誤按重新整理要接得回來：這一輪的設定與進度存在這個分頁，關掉分頁或按離開才清掉 */
export function useKeepRound<T, P>(
  unit: string,
  { started, round, reopen }: { started: boolean; round: T; reopen: (round: T) => void },
  progress: P,
  load: (progress: P) => void,
) {
  /** 還沒讀過就先不寫，不然一進頁面就把上次的清掉 */
  const ready = useRef(false);
  useEffect(() => {
    const saved = readRound<{ round: T; progress: P }>(unit);
    if (!saved) return;
    reopen(saved.round);
    load(saved.progress);
    // 只在進頁面時讀一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const value = JSON.stringify({ round, progress });
  useEffect(() => {
    if (started) saveRound(unit, JSON.parse(value));
    else if (ready.current) saveRound(unit, null);
    ready.current = true;
  }, [unit, started, value]);
}
