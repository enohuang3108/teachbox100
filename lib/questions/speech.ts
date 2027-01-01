"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export { SPEECH_RATES } from "@/lib/questions/types";

export interface SpeechPreferences {
  reading: boolean;
  speechRate: number;
  voiceURI: string;
}

/** Chrome 另附 Google 線上聲音，有就只列 Google 國語、粵語、普通話；其他瀏覽器列系統中文聲音。 */
export function chineseVoices(voices: readonly SpeechSynthesisVoice[]) {
  const chinese = voices.filter((voice) => /^zh(?:[-_]|$)/i.test(voice.lang));
  const google = chinese.filter((voice) => voice.name.startsWith("Google"));
  return google.length ? google : chinese;
}

/** 聲音屬於裝置；分享或換機找不到原聲音時，回到台灣華語、其他中文。 */
export function questionVoice(allVoices: readonly SpeechSynthesisVoice[], voiceURI: string) {
  const voices = chineseVoices(allVoices);
  return voices.find((voice) => voice.voiceURI === voiceURI)
    ?? voices.find((voice) => /^zh[-_]TW$/i.test(voice.lang))
    ?? voices.find((voice) => /^zh(?:[-_]|$)/i.test(voice.lang));
}

/** 外層那三項是預設（設定頁改的），單元自己改過的欄位放 units */
interface SpeechStore extends SpeechPreferences {
  /** 老師在設定頁改過預設 */
  chosen?: boolean;
  units: Record<string, Partial<SpeechPreferences>>;
}

/** 2026-12-29 以前朗讀預設是開的，沒動過設定的人瀏覽器裡也存著「開」：改成關。自己選過的不動 */
export function migrateSpeech(persisted: unknown, version: number) {
  const state = persisted as SpeechStore;
  return version >= 1 || state.chosen ? state : { ...state, reading: false };
}

/** 朗讀偏好跟著老師與這台裝置走 */
export const useSpeechStore = create<SpeechStore>()(
  persist(
    (): SpeechStore => ({
      reading: false,
      speechRate: 0.9,
      voiceURI: "",
      units: {},
    }),
    { name: "question-speech", version: 1, migrate: migrateSpeech },
  ),
);

/**
 * 唸一段題目，結束、失敗或放棄時呼叫 onDone 一次；回傳的函式停止朗讀並不再回呼。
 * 底線唸成「空格」，不然有的聲音會跳過、有的會唸「底線」。
 * 自然結束時不 cancel —— 中斷音訊尾端會爆音。有些瀏覽器不回報自動播放被擋：
 * 未開始先等五秒，開始後留足長題時間。
 */
export function speakQuestion(
  text: string,
  { speechRate, voiceURI }: Pick<SpeechPreferences, "speechRate" | "voiceURI">,
  onDone: () => void,
): () => void {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) {
    onDone();
    return () => {};
  }
  let active = true;
  let endedNaturally = false;
  let watchdog: number;
  const finish = () => {
    if (!active) return;
    active = false;
    window.clearTimeout(watchdog);
    onDone();
  };
  const utterance = new SpeechSynthesisUtterance(text.replace(/[_＿]+/g, "空格"));
  utterance.lang = "zh-TW";
  const voice = questionVoice(synth.getVoices(), voiceURI);
  if (voice) utterance.voice = voice;
  utterance.rate = speechRate;
  utterance.onend = () => {
    endedNaturally = true;
    finish();
  };
  utterance.onerror = finish;
  watchdog = window.setTimeout(finish, 5000);
  utterance.onstart = () => {
    if (!active) return;
    window.clearTimeout(watchdog);
    watchdog = window.setTimeout(finish, Math.max(60_000, text.length * 1000 / speechRate));
  };
  // 等這輪同步程式跑完才開口：元件一掛上就唸時，dev 的 StrictMode 會同步地掛上→卸下→再掛上，
  // speak→cancel→speak 在 Chrome 會唸兩次；卸下的那一次到這裡已經不 active，就不唸
  let spoken = false;
  queueMicrotask(() => {
    if (!active) return;
    spoken = true;
    try {
      synth.speak(utterance);
    } catch {
      finish();
    }
  });
  return () => {
    active = false;
    window.clearTimeout(watchdog);
    utterance.onstart = null;
    utterance.onend = null;
    utterance.onerror = null;
    if (spoken && !endedNaturally) synth.cancel();
  };
}
