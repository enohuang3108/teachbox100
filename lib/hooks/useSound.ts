import { Howl } from "howler";
import { useCallback, useEffect } from "react";
import { createUISFX } from "uisfx";
import type { Power } from "@/lib/cannon/game";
import { useAudioStore } from "@/lib/monopoly/audio";

// 答對／答錯改用 uisfx 合成音（minimal pack），不再抓 mp3。
// createUISFX 有 typeof window 守衛、AudioContext 延遲建立，模組層級建立在 SSR 下安全。
export const ui = createUISFX({ pack: "minimal", volume: 1 });

// 音檔版本：更換同名音檔後 bump 此值，強制瀏覽器重新抓取（避免吃到舊快取）
const V = "2";
const url = (name: string) => `/sounds/${name}.mp3?v=${V}`;

// 各音效的基準音量（實際播放時再乘上使用者設定的音效音量）
const BASE_VOLUME = {
  dice: 0.6,
  money: 0.5,
  jail: 0.5,
  chop: 1,
  cannon: 0.8,
  "meteor-fall": 0.8,
  "lightning-charge": 0.8,
  "meteor-boom": 0.9,
} as const;

const CAST = { meteor: "meteor-fall", lightning: "lightning-charge" } as const satisfies Record<Power, string>;

// 只有大富翁、鋪軌大作戰、城堡戰用得到：第一次播才建立。模組層級 new Howl 會讓每個用 useSound 的頁面一載入就抓 mp3
const howls: Partial<Record<keyof typeof BASE_VOLUME, Howl>> = {};
const howl = (name: keyof typeof BASE_VOLUME) =>
  (howls[name] ??= new Howl({ src: [url(name)], volume: BASE_VOLUME[name] }));

export const useSound = () => {
  const sfxVolume = useAudioStore((s) => s.sfxVolume);

  // 在組件卸載時停止所有音效
  useEffect(() => {
    return () => {
      ui.stopAll();
      Object.values(howls).forEach((h) => h.stop());
    };
  }, []);

  // uisfx 的 play() 會自行 resume 被暫停的 AudioContext，呼叫點都在點擊事件內即可
  const playCorrectSound = useCallback(() => {
    ui.play("success", { volume: sfxVolume });
  }, [sfxVolume]);

  const playWrongSound = useCallback(() => {
    ui.play("stop", { volume: sfxVolume });
  }, [sfxVolume]);

  // 延後 0.4 秒：對上 3D 骰子拋起後落地翻滾的那一刻，按下當下就響會比畫面早
  const playDiceSound = useCallback(() => {
    // 按下當下就建立，這 0.4 秒剛好拿來抓檔；金錢、監獄在棋子走完後才響，順便先抓
    const dice = howl("dice");
    howl("money");
    howl("jail");
    window.setTimeout(() => {
      dice.volume(BASE_VOLUME.dice * sfxVolume);
      dice.play();
    }, 400);
  }, [sfxVolume]);

  // 金錢增加／減少共用同一音效
  const playMoneySound = useCallback(() => {
    const money = howl("money");
    money.volume(BASE_VOLUME.money * sfxVolume);
    money.play();
  }, [sfxVolume]);

  // 被抓進監獄的警笛音效
  const playJailSound = useCallback(() => {
    const jail = howl("jail");
    jail.volume(BASE_VOLUME.jail * sfxVolume);
    jail.play();
  }, [sfxVolume]);

  /** 鋪軌大作戰清掉樹或石頭 */
  const playChopSound = useCallback(() => {
    const chop = howl("chop");
    chop.volume(BASE_VOLUME.chop * sfxVolume);
    chop.play();
  }, [sfxVolume]);

  /** 城堡戰開砲；強化彈在後面才出現，順便先抓它的音檔 */
  const playCannonSound = useCallback(() => {
    Object.values(CAST).forEach(howl);
    howl("meteor-boom");
    const cannon = howl("cannon");
    cannon.volume(BASE_VOLUME.cannon * sfxVolume);
    cannon.play();
  }, [sfxVolume]);

  const stopPowerCast = useCallback(() => {
    Object.values(CAST).forEach((name) => howls[name]?.stop());
  }, []);

  /** 強化彈命中前那段，長度對上 3D：火隕石墜落 3.2 秒、閃電魔法陣與蓄力 3 秒 */
  const playPowerCast = useCallback(
    (power: Power) => {
      const cast = howl(CAST[power]);
      cast.volume(BASE_VOLUME[CAST[power]] * sfxVolume);
      cast.play();
    },
    [sfxVolume],
  );

  /** 強化彈打到城堡，火隕石和閃電同一聲；畫面快慢不一定，前一段沒播完就收掉 */
  const playPowerBoom = useCallback(() => {
    stopPowerCast();
    const boom = howl("meteor-boom");
    boom.volume(BASE_VOLUME["meteor-boom"] * sfxVolume);
    boom.play();
  }, [sfxVolume, stopPowerCast]);

  /** 轉盤轉動中的迴圈音，回傳 handle 讓呼叫端在結果出來時 stop() */
  const playSpinLoop = useCallback(
    () => ui.play("loading", { volume: sfxVolume }),
    [sfxVolume],
  );

  /** 計分板加分／減分：短促、可連按，不用慶祝感的 success */
  const playAddSound = useCallback(() => {
    ui.play("select", { volume: sfxVolume });
  }, [sfxVolume]);

  const playSubtractSound = useCallback(() => {
    ui.play("deselect", { volume: sfxVolume });
  }, [sfxVolume]);

  const playBonusSound = useCallback(() => {
    ui.play("bonus", { volume: sfxVolume });
  }, [sfxVolume]);

  /** 出題前倒數的每一拍（3、2、1） */
  const playCountdownTick = useCallback(() => {
    ui.play("progress-step", { volume: sfxVolume });
  }, [sfxVolume]);

  /** 倒數結束、題目出現 */
  const playGoSound = useCallback(() => {
    ui.play("start", { volume: sfxVolume });
  }, [sfxVolume]);

  /** 破解密碼：鎖打開，緊接一段完整的慶祝 */
  const playUnlockSound = useCallback(() => {
    ui.play("unlock", { volume: sfxVolume });
    window.setTimeout(() => ui.play("achievement", { volume: sfxVolume }), 120);
  }, [sfxVolume]);

  /** 一局分出勝負 */
  const playVictorySound = useCallback(() => {
    ui.play("achievement", { volume: sfxVolume });
  }, [sfxVolume]);

  return {
    playCorrectSound,
    playUnlockSound,
    playVictorySound,
    playWrongSound,
    playSpinLoop,
    playAddSound,
    playSubtractSound,
    playBonusSound,
    playCountdownTick,
    playGoSound,
    playDiceSound,
    playMoneySound,
    playJailSound,
    playChopSound,
    playCannonSound,
    playPowerCast,
    playPowerBoom,
    stopPowerCast,
  };
};
