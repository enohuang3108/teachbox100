"use client";

import { useEffect, type ReactNode } from "react";
import { StageConfetti } from "@/components/organisms/StageConfetti";
import { paperCannons } from "@/lib/helpers/confetti-effects";
import { loadSounds, useSound } from "@/lib/hooks/useSound";

/** 立石光圈在這一刻連完：石頭落下 320ms ＋ engine.js 的 SOLVE 時間軸；改了要一起改 globals.css 的 --open */
const OPEN_MS = 4690;

/**
 * 破解成功：石頭放進密碼的洞，魔法陣亮起、立石一根根點亮連成一圈（石台自己演），這裡只配聲音、紙膠帶與紙屑。
 */
/** children（再玩一局）跟在紙膠帶後面出現 */
export function WinCelebration({ sound, children }: { sound: boolean; children?: ReactNode }) {
  const { playFile, stopFile } = useSound();

  // 降低動態效果不等於靜音：畫面直接給結果，聲音照樣走完
  useEffect(() => {
    if (!sound) return;
    loadSounds("password-unlock");
    const timer = setTimeout(() => playFile("password-unlock"), OPEN_MS);
    return () => {
      clearTimeout(timer);
      stopFile("password-unlock");
    };
    // 只在這一次揭曉時排一次，音量變動不重播
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound]);

  return (
    <div className="password-win flex w-full flex-col items-center gap-6">
      <StageConfetti
        onReady={(fire) => {
          const timers: ReturnType<typeof setTimeout>[] = [
            setTimeout(() => timers.push(paperCannons(fire, 1200)), OPEN_MS + 340),
          ];
          return () => timers.forEach(clearTimeout);
        }}
      />
      <p className="password-win-tape unlock-late w-[min(100%,40rem)] bg-primary px-6 py-3 text-center text-[clamp(2rem,5vw,3.5rem)] font-black leading-tight text-primary-foreground">
        破解成功！
      </p>
      {children && <div className="unlock-late password-win-enter">{children}</div>}
    </div>
  );
}
