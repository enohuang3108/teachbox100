import { createContext, useContext } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const DEFAULT_MUSIC = 0.3;
export const DEFAULT_SFX = 0.7;

/** 噪音計用麥克風聽教室，自己放音樂會被算進去 */
export const hasMusic = (unit: string) => unit !== "noise";
/** 考試與計時預設安靜，老師要的話自己開 */
const QUIET_UNITS = ["timer"];

// 音量整站共用；背景音樂開不開各單元自己記。音效開不開記在各單元自己的 store（sound），大富翁沒有那一欄，記在這裡
interface AudioStore {
  /** 0–1 */
  bgmVolume: number;
  sfxVolume: number;
  /** 老師在哪個單元動過背景音樂的開關；沒動過用預設 */
  music: Record<string, boolean>;
  monopolySound: boolean;
}

export const useAudioStore = create<AudioStore>()(
  persist(
    (): AudioStore => ({ bgmVolume: DEFAULT_MUSIC, sfxVolume: DEFAULT_SFX, music: {}, monopolySound: true }),
    // 以前只有大富翁有音量，名字沿用，老師調過的才會留著
    { name: "monopoly-audio" },
  ),
);

export const useMusicOn = (unit: string) =>
  useAudioStore((s) => hasMusic(unit) && s.bgmVolume > 0 && (s.music[unit] ?? !QUIET_UNITS.includes(unit)));

/** 包住的範圍裡 useSound 都不出聲。其他單元在播之前自己看 sound，大富翁的聲音散在很多元件裡，用這個關 */
export const SfxMuted = createContext(false);
/** 現在音效要多大聲，靜音是 0 */
export const useSfxVolume = () => {
  const muted = useContext(SfxMuted);
  return useAudioStore((s) => (muted ? 0 : s.sfxVolume));
};
