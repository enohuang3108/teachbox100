"use client";

import ThreeDCoin from "@/components/atoms/3DCoin";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { Tip } from "@/components/templates/GamePageTemplate";
import { GAME_STAGE_ID } from "@/components/templates/PageTemplate";
import { useInsets, type Insets } from "@/lib/hooks/useInsets";
import { PLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type SyntheticEvent } from "react";
import { MONEY, type MoneyValue } from "@/lib/coin/introduction";
import { MoneyCard } from "./MoneyCard";

export interface IntroView {
  /** 正在看的面額；null 是全景 */
  value: number | null;
  /** 翻到背面 */
  back: boolean;
  /** 指到或按 Tab 停在哪一枚，它會浮起來一點 */
  hover: number | null;
}
/** 3D 展場：正式頁是自己的引擎（components/coin-intro-lite/），開發時的 /three/coin-intro 是 three.js 版（IntroWorld.tsx） */
export interface IntroSceneProps {
  view: IntroView;
  insets: Insets;
  spots: { key: string; label: string; onPress: () => void; className?: string }[];
  /** 看得到的那面照片都到齊了 */
  onReady: () => void;
  /** 畫不出 3D，或顯示卡中途收走 */
  onFail: () => void;
}

const VALUES = MONEY.map((money) => money.value);
const nameOf = (value: MoneyValue) => `${value} 元`;
/** 滑鼠指到或按 Tab 停在哪一枚錢上 */
const valueAt = ({ target }: SyntheticEvent) => VALUES.find((value) => nameOf(value) === (target as Element).closest("button")?.getAttribute("aria-label")) ?? null;

/** 認識新臺幣的舞台：美術館的一面牆鋪滿螢幕，點一枚鏡頭就飛過去，旁邊開說明卡 */
export function MoneyGallery({ guide, Scene, onReady }: { guide?: string; Scene: ComponentType<IntroSceneProps>; onReady: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [zone, insets] = useInsets();
  const [flat, setFlat] = useState(false);
  // 關掉說明卡後 value 留著：退場動畫中卡片內容不變，焦點也知道要還給哪一枚
  const [value, setValue] = useState<MoneyValue>(1);
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState(false);
  const [hover, setHover] = useState<MoneyValue | null>(null);
  const view = useMemo<IntroView>(() => ({ value: open ? value : null, back, hover }), [open, value, back, hover]);

  const show = (next: MoneyValue) => {
    setValue(next);
    setOpen(true);
    setBack(false);
    setHover(null);
  };
  const close = () => {
    setOpen(false);
    setBack(false);
  };
  const step = (by: 1 | -1) => show(VALUES[(VALUES.indexOf(value) + by + VALUES.length) % VALUES.length] ?? 1);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      // 「?」的說明開著時，左右鍵是給它捲動用的
      if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div
      ref={stage}
      data-flat={flat || undefined}
      style={{ "--card-w": "clamp(21rem, 33vw, 40rem)" } as CSSProperties}
      // 手機的頂列也浮在場景上：把模板讓給頂列的 5rem 收回來
      // 展間是暗的：3D 還沒畫好就先給深色底，才不會從一片白跳成一片暗
      className={cn(
        "@container relative isolate flex h-svh min-h-[32rem] w-full flex-col overflow-clip max-md:-mt-20 [#game-stage:fullscreen_&]:mt-0 [#game-stage:fullscreen_&]:h-dvh",
        flat ? "bg-[#f8f3e8]" : "bg-[#0c1a2b]",
      )}
    >
      {!flat && (
        // 點場景的空地就飛回全景；鍵盤用 Esc
        <div
          role="presentation"
          className={cn("absolute inset-0", open && "cursor-pointer")}
          onClick={(event) => open && valueAt(event) === null && close()}
          onPointerOver={(event) => event.pointerType === "mouse" && setHover(valueAt(event))}
          onPointerLeave={() => setHover(null)}
          onFocus={(event) => setHover(valueAt(event))}
          onBlur={() => setHover(null)}
        >
          <Scene
            insets={insets}
            view={view}
            onReady={onReady}
            onFail={() => {
              setFlat(true);
              onReady();
            }}
            spots={VALUES.map((item) => ({ key: String(item), label: nameOf(item), onPress: () => show(item), className: "cursor-pointer touch-manipulation" }))}
          />
        </div>
      )}

      <div className="absolute top-[calc(env(safe-area-inset-top)+5.5rem)] right-3 z-(--z-sticky) flex md:right-4 [#game-stage:fullscreen_&]:top-4">
        <TooltipProvider delayDuration={350} skipDelayDuration={600}>
          <Tip label="全螢幕" side="left">
            <FullscreenButton targetId={GAME_STAGE_ID} floatingExit={false} className={PLAY_BTN} />
          </Tip>
        </TooltipProvider>
      </div>

      {/* 鏡頭框的那一塊：避開頂列、右邊的圓鈕與說明卡 */}
      <div
        ref={zone}
        className={cn(
          "pointer-events-none min-h-0 flex-1 [container-type:size] [#game-stage:fullscreen_&]:mt-4!",
          open ? "mx-3 mt-21 mb-2 md:mt-22 md:mr-[calc(var(--card-w)+6rem)] md:mb-4 md:ml-6" : "mx-2 mt-28 mb-16 md:mx-[4.75rem] landscape:mt-22",
        )}
      >
        {flat && (
          <div className="pointer-events-auto grid size-full place-items-center">
            {!open ? (
              <div className="grid w-full max-w-5xl grid-cols-4 items-center gap-x-[4cqw] gap-y-[5cqh] md:grid-cols-20">
                {VALUES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-label={nameOf(item)}
                    onClick={() => show(item)}
                    className={cn("cursor-pointer transition-transform duration-press ease-out active:scale-[0.97] pointer-fine:hover:-translate-y-[3px]", item >= 100 ? "col-span-2 md:col-span-4" : "md:col-span-5")}
                  >
                    <ThreeDCoin coinValue={item} className={item >= 100 ? "w-full" : "w-[min(100%,24cqh)]"} />
                    <span aria-hidden className="text-h3 text-ink mt-2 block">{nameOf(item)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <ThreeDCoin coinValue={value} front={!back} className={value >= 100 ? "w-[min(92cqw,180cqh)]" : "w-[min(80cqw,86cqh)]"} />
            )}
          </div>
        )}
      </div>
      {open && <div aria-hidden className="h-[52%] shrink-0 md:hidden" />}

      {guide && (
        <p
          className={cn(
            "bg-card text-ink border-border pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full border px-5 py-2 text-center text-[clamp(0.85rem,1.2cqw,1.4rem)] font-bold text-balance shadow-xs transition-opacity duration-hover ease-out",
            open && "opacity-0",
          )}
        >
          {guide}
        </p>
      )}

      <DialogPrimitive.Root open={open} modal={false} onOpenChange={(next) => !next && close()}>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => document.querySelector("dialog[open]") && event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // 場景下一格才把按鈕放回來，放回來才接得住焦點
            requestAnimationFrame(() => requestAnimationFrame(() => stage.current?.querySelector<HTMLElement>(`button[aria-label="${nameOf(value)}"]`)?.focus({ preventScroll: true })));
          }}
          className="bg-card border-border data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-10 md:data-[state=open]:slide-in-from-bottom-0 md:data-[state=open]:slide-in-from-right-16 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-10 md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=closed]:slide-out-to-right-16 absolute inset-x-3 bottom-3 z-(--z-sticky) flex h-[calc(52%-0.75rem)] flex-col overflow-hidden rounded-2xl border shadow-lg outline-none ease-out data-[state=closed]:duration-200 data-[state=open]:duration-300 motion-reduce:animate-none md:inset-x-auto md:top-22 md:right-[4.75rem] md:bottom-auto md:h-auto md:max-h-[calc(100%-6.5rem)] md:w-(--card-w) [#game-stage:fullscreen_&]:md:top-4 [#game-stage:fullscreen_&]:md:max-h-[calc(100%-2rem)]"
        >
          <MoneyCard value={value} back={back} onTurn={setBack} onStep={step} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Root>
    </div>
  );
}
