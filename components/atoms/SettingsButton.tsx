"use client";

import { SettingsGearIcon } from "@/components/atoms/ani-icons/settings-gear";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";

/** 遊戲右上角的設定鈕；要放在 TooltipProvider 裡面 */
export function SettingsButton({
  onClick,
  className = `${ACTION_BTN} flex items-center justify-center`,
  tipSide,
}: {
  onClick: () => void;
  className?: string;
  tipSide?: "left" | "right";
}) {
  return (
    <Tip label="設定" side={tipSide}>
      <button
        type="button"
        aria-label="設定"
        onClick={onClick}
        className={className}
      >
        <SettingsGearIcon size={20} />
      </button>
    </Tip>
  );
}
