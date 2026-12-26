"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/atoms/shadcn/popover";
import { Slider } from "@/components/atoms/shadcn/slider";
import { Tip } from "@/components/templates/GamePageTemplate";
import { DEFAULT_MUSIC, DEFAULT_SFX, hasMusic, useAudioStore, useMusicOn } from "@/lib/audio";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { PLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { Bell, BellOff, Music, Volume2, VolumeX, type LucideIcon } from "lucide-react";

/** 開到這麼小等於沒開，重新打開時回到預設 */
const FAINT = 0.1;

function Row({ label, icon: Icon, off: Off, on, volume, fallback, onChange }: {
  label: string;
  icon: LucideIcon;
  off?: LucideIcon;
  on: boolean;
  volume: number;
  fallback: number;
  /** 靜音時音量不動，打開才回得去 */
  onChange: (on: boolean, volume: number) => void;
}) {
  const Now = on ? Icon : (Off ?? Icon);
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        aria-label={`${on ? "關閉" : "開啟"}${label}`}
        aria-pressed={on}
        onClick={() => onChange(!on, !on && volume < FAINT ? fallback : volume)}
        className={cn(
          "duration-press relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border transition-transform ease-out active:scale-[0.97]",
          on ? "bg-secondary border-border text-ink" : "bg-card border-border text-muted-foreground",
        )}
      >
        <Now size={20} aria-hidden />
        {!on && !Off && <span aria-hidden className="absolute h-0.5 w-6 rotate-45 rounded-full bg-current" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="text-caption flex items-center justify-between">
          <span className="text-ink font-bold">{label}</span>
          <span className="text-muted-foreground tabular-nums">{on ? Math.round(volume * 100) : "靜音"}</span>
        </div>
        <Slider
          className="py-2"
          min={0}
          max={1}
          step={0.05}
          value={[on ? volume : 0]}
          onValueChange={([value]) => onChange(value > 0, value > 0 ? value : volume)}
          aria-label={`${label}音量`}
        />
      </div>
    </div>
  );
}

/**
 * 遊玩頁的聲音鈕：打開後背景音樂與音效各一列，各自靜音、各自調音量。
 * 不會出聲的單元不給 sound，就只有背景音樂。要放在 TooltipProvider 裡面。
 */
export function SoundPanel({ unit, sound, onSound, row = false }: {
  unit: string;
  sound?: boolean;
  onSound?: (on: boolean) => void;
  /** 桌機的圓鈕也是橫排。橫排往下開，才不會切掉或蓋住旁邊的鈕；手機每個單元都是橫排 */
  row?: boolean;
}) {
  const { bgmVolume, sfxVolume } = useAudioStore();
  const music = useMusicOn(unit);
  const sfx = !!sound && sfxVolume > 0;
  const isMobile = useIsMobile();
  const side = row || isMobile ? "bottom" : "left";

  return (
    <Popover>
      <Tip label="聲音設定" side="left">
        <PopoverTrigger aria-label="聲音設定" className={PLAY_BTN}>
          {music || sfx ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}
        </PopoverTrigger>
      </Tip>
      <PopoverContent
        side={side}
        align="start"
        sideOffset={10}
        collisionPadding={12}
        aria-label="聲音設定"
        className="bg-card z-(--z-modal) w-72 space-y-3 rounded-2xl"
      >
        {hasMusic(unit) && (
          <Row
            label="背景音樂"
            icon={Music}
            on={music}
            volume={bgmVolume}
            fallback={DEFAULT_MUSIC}
            onChange={(on, volume) => useAudioStore.setState((s) => ({ bgmVolume: volume, music: { ...s.music, [unit]: on } }))}
          />
        )}
        {onSound && (
          <Row
            label="音效"
            icon={Bell}
            off={BellOff}
            on={sfx}
            volume={sfxVolume}
            fallback={DEFAULT_SFX}
            onChange={(on, volume) => {
              useAudioStore.setState({ sfxVolume: volume });
              if (on !== sound) onSound(on);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
