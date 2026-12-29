"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { speakQuestion, useSpeechStore, type SpeechPreferences } from "./speech";

/** 這個單元現在用的：自己改過的欄位優先，其他用預設 */
export function useUnitSpeech(): SpeechPreferences & { change: (patch: Partial<SpeechPreferences>) => void } {
  const path = usePathname();
  const { reading, speechRate, voiceURI, units } = useSpeechStore();
  const change = (patch: Partial<SpeechPreferences>) => useSpeechStore.setState((s) => ({ units: { ...s.units, [path]: { ...s.units[path], ...patch } } }));
  return { reading, speechRate, voiceURI, ...units[path], change };
}

/**
 * 出題時自動唸題目。current 換成另一個物件（換題、重抽同一題）就重唸；回傳 true 表示還在唸，
 * 遊戲這段時間先不開放作答。靜音、關閉朗讀或沒有題目時直接回 false。
 */
export function useQuestionReading(current: object | null, text: string, sound: boolean) {
  const { reading, speechRate, voiceURI } = useUnitSpeech();
  const [doneFor, setDoneFor] = useState<object | null>(null);
  const on = current !== null && reading && sound;
  useEffect(() => {
    if (!on) return;
    return speakQuestion(text, { speechRate, voiceURI }, () => setDoneFor(current));
    // 換聲音或語速不重唸這一題
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, current]);
  return on && doneFor !== current;
}

/**
 * 選項右上角的喇叭：按了唸那個選項，按下一個先停掉上一個；換題、靜音或離開畫面就停。
 * 關閉朗讀或靜音時回 null，畫面上就不放喇叭。
 */
export function useOptionReading(current: object | null, sound: boolean) {
  const { reading, speechRate, voiceURI } = useUnitSpeech();
  const stop = useRef(() => {});
  const on = current !== null && reading && sound;
  useEffect(() => () => stop.current(), [on, current]);
  const speak = useCallback((text: string) => {
    stop.current();
    stop.current = speakQuestion(text, { speechRate, voiceURI }, () => {});
  }, [speechRate, voiceURI]);
  return on ? speak : null;
}
