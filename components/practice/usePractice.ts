"use client";

import type { AnswerFeedback } from "@/components/ultimate-password/FeedbackOverlay";
import { useSound } from "@/lib/hooks/useSound";
import { useStoredState } from "@/lib/hooks/useStoredState";
import { useEffect, useRef, useState } from "react";

// 與終極密碼同節奏：答錯停得比答對久一點，讓全班看清楚
const FEEDBACK_MS = { correct: 1000, wrong: 1600 };

/**
 * 一題一題練、沒有一局的教材（金錢、時鐘）共用的狀態：設定卡、聲音、答題回饋。
 * 回傳值整包交給 GamePageTemplate；答案對不對、題目怎麼換由頁面自己決定。
 */
export function usePractice() {
  // 記在這台裝置的設定要等瀏覽器端才有，先擋住設定卡與 DOM 教具；3D 舞台照預設值先畫
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const [sound, setSound] = useStoredState("practiceSound", true);
  const { playCorrectSound, playWrongSound } = useSound();

  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const clearFeedback = () => {
    window.clearTimeout(timer.current);
    setFeedback(null);
  };

  /** 響一聲、貼上紙膠帶，時間到收掉再呼叫 then（答對換題，答錯回到同一題）。鍵盤按的不演動畫 */
  const judge = (
    correct: boolean,
    { title, detail, animated }: Pick<AnswerFeedback, "title" | "detail" | "animated">,
    then: () => void,
  ) => {
    if (sound) (correct ? playCorrectSound : playWrongSound)();
    const kind = correct ? "correct" : "wrong";
    setFeedback({ kind, title, detail, animated, duration: FEEDBACK_MS[kind] });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setFeedback(null);
      then();
    }, FEEDBACK_MS[kind]);
  };

  return { hydrated, started, setStarted, setupOpen, setSetupOpen, sound, setSound, feedback, judge, clearFeedback };
}

export type Practice = ReturnType<typeof usePractice>;
