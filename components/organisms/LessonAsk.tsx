"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { useLessonAsk } from "@/lib/lessons/ask";
import { useEffect, useRef } from "react";

/** 打開存好的課程時，上次的還沒結束就先問，不直接蓋掉。onBlock：問的時候遊戲要停住 */
export function LessonAsk({ onBlock }: { onBlock?: (blocked: boolean) => void }) {
  const ask = useLessonAsk((s) => s.ask);
  // 關閉時字留著，不會在消失那一刻變掉
  const shown = useRef(ask);
  if (ask) shown.current = ask;
  const asking = ask !== null;
  useEffect(() => {
    if (!asking) return;
    onBlock?.(true);
    return () => onBlock?.(false);
  }, [asking, onBlock]);
  // 沒選就離開這一頁：不要跟到別的單元去
  useEffect(() => () => useLessonAsk.setState({ ask: null }), []);
  const close = () => useLessonAsk.setState({ ask: null });

  return (
    <ConfirmDialog
      open={asking}
      title="上次的還沒結束"
      description={`打開「${shown.current?.title ?? ""}」的話，${shown.current?.lost ?? ""}會清掉。`}
      cancel="接著玩原本的"
      confirm="開始新的"
      onCancel={close}
      onConfirm={() => {
        close();
        ask?.open();
      }}
    />
  );
}
