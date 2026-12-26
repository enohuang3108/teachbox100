"use client";

import { Howl } from "howler";
import { useEffect } from "react";
import { useAudioStore } from "@/lib/monopoly/audio";
import { pageSettled } from "@/lib/page-settled";
import type { GamePhase } from "@/lib/monopoly/types";

// 遊玩中的背景音樂與最後結算畫面音樂，皆循環播放、共用背景音樂音量。
// 3D 畫好之後才建：放在模組最上層的話，換頁進來時光是開 AudioContext 就卡 0.2 秒（白板條件）。
// 也不要等到開局才建：howler 在建第一個 Howl 時才開始聽「使用者碰了畫面」，iPad 要靠按「開始遊戲」那一下解鎖聲音
const create = () => {
  const loop = (src: string) => new Howl({ src: [src], loop: true, volume: 0.3 });
  return { bgm: loop("/sounds/monopoly-bgm.mp3"), gameover: loop("/sounds/gameover.mp3") };
};
let tracks: ReturnType<typeof create> | undefined;
const music = () => (tracks ??= create());
void pageSettled.then(() => setTimeout(music, 300));

export function BgmController({ phase }: { phase: GamePhase }) {
  const bgmVolume = useAudioStore((s) => s.bgmVolume);

  // 音量設定變動時即時套用到兩首曲子
  useEffect(() => {
    const { bgm, gameover } = music();
    bgm.volume(bgmVolume);
    gameover.volume(bgmVolume);
  }, [bgmVolume]);

  // 依階段切換曲目：遊玩 → bgm；結算 → gameover。離開時全部停止。
  useEffect(() => {
    const { bgm, gameover } = music();
    if (phase === "gameover") {
      bgm.stop();
      if (!gameover.playing()) gameover.play();
    } else {
      gameover.stop();
      if (!bgm.playing()) bgm.play();
    }
    return () => {
      bgm.stop();
      gameover.stop();
    };
  }, [phase]);

  return null;
}
