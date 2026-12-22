"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { Insets } from "@/lib/hooks/useInsets";
import type { Feedback, Weapon } from "@/lib/quest/game";
import { cn } from "@/lib/utils";
import { foeName } from "./foes";

/** 浮島上看得到的一切：走到第幾隻、眼前這隻剩幾滴、這一題的回饋、輸贏 */
export interface QuestView {
  monsters: number;
  stage: number;
  hp: number;
  shield: boolean;
  weapon: Weapon | null;
  feedback: Feedback | null;
  result: "win" | "lose" | null;
}

export interface SceneProps {
  view: "tour" | "ready" | "game";
  state: QuestView;
  insets: Insets;
  /** 正要走到這一隻面前 */
  approaching: boolean;
  /** 3D 畫不出來，改用靜態圖 */
  flat: boolean;
  /** 走到了、怪物也跳出來了 */
  onArrival: () => void;
  /** 打中了（怪物、護盾，或是玩家自己）；animated 是有沒有演出招 */
  onContact: (animated: boolean) => void;
  onFail: () => void;
}

/** 3D 浮島；沒有 WebGL 時只留怪物名字與血量 */
export function QuestStage({
  Scene,
  view,
  state,
  insets,
  approaching,
  onApproach,
  onContact,
  className,
}: {
  Scene: ComponentType<SceneProps>;
  view: "tour" | "ready" | "game";
  state: QuestView;
  insets: Insets;
  approaching: boolean;
  onApproach: (active: boolean) => void;
  onContact: (animated: boolean) => void;
  className?: string;
}) {
  const [flat, setFlat] = useState(false);
  const contact = useRef(onContact);
  useEffect(() => { contact.current = onContact; }, [onContact]);
  const arrived = useCallback(() => onApproach(false), [onApproach]);
  const fail = useCallback(() => { setFlat(true); onApproach(false); }, [onApproach]);

  // 畫不出來時流程照走：不等走路、不等打中
  useEffect(() => { if (flat) contact.current(false); }, [state, flat]);
  useEffect(() => { if (flat && approaching) onApproach(false); }, [flat, approaching, onApproach]);

  return (
    <div className={cn("absolute inset-0", className)}>
      <Scene view={view} state={state} insets={insets} approaching={approaching} flat={flat} onArrival={arrived} onContact={onContact} onFail={fail} />
      {flat && view !== "game" && (
        <div className={cn(
          "absolute inset-x-0 inset-y-20",
          view === "tour" ? "right-(--setup-w) hidden md:block" : "md:bottom-[23%]",
        )}>
          <Image src="/images/quest-valley.webp" alt="" fill unoptimized className="object-contain" />
        </div>
      )}
      {flat && view === "game" && !state.result && (
        <div className="absolute inset-x-0 top-24 flex flex-col items-center gap-2">
          <p className="text-h2 text-ink">{foeName(state.stage, state.monsters)}</p>
        </div>
      )}
    </div>
  );
}
