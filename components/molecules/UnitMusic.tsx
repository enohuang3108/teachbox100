"use client";

import { useAudioStore, useMusicOn } from "@/lib/audio";
import { pageSettled } from "@/lib/page-settled";
import { Howl } from "howler";
import { useEffect } from "react";

// 每個單元先共用同一首。award 是大富翁的結算音樂：原檔比遊玩時那首大聲 12 dB，會蓋過公布加分與冠軍的音效，乘小到一樣大
const TRACKS = {
  play: { src: "/sounds/monopoly-bgm.mp3", level: 1 },
  award: { src: "/sounds/gameover.mp3", level: 0.25 },
};
export type Track = keyof typeof TRACKS;

const create = () => {
  // 真的要播才下載：關掉音樂、沒按開始的人不用抓
  const loop = (track: Track) => new Howl({ src: [TRACKS[track].src], loop: true, preload: false });
  return { play: loop("play"), award: loop("award") };
};
let howls: ReturnType<typeof create> | undefined;
const tracks = () => (howls ??= create());
// 3D 畫好之後才建：換頁進來時光是開 AudioContext 就卡 0.2 秒（白板條件）。
// 也不要等到開始才建：howler 在建第一個 Howl 時才開始聽「使用者碰了畫面」，iPad 要靠按「開始」那一下解鎖聲音
void pageSettled.then(() => setTimeout(tracks, 300));

/** 開始之後循環播放背景音樂，離開單元、回設定頁或關掉音樂就停 */
export function UnitMusic({ unit, playing, track = "play" }: { unit: string; playing: boolean; track?: Track }) {
  const on = useMusicOn(unit) && playing;
  const volume = useAudioStore((s) => s.bgmVolume);

  useEffect(() => {
    if (on) tracks()[track].volume(volume * TRACKS[track].level);
  }, [on, track, volume]);

  useEffect(() => {
    if (!on) return;
    const music = tracks()[track];
    if (music.state() === "unloaded") music.load();
    music.play();
    return () => void music.stop();
  }, [on, track]);

  return null;
}
