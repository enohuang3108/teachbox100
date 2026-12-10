import { useRef, useState } from "react";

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
