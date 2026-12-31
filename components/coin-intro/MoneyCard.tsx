import { Money } from "@/components/practice/Money";
import { PLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { MONEY, exchanges, isBill, type MoneyValue } from "@/lib/coin/introduction";

/** 說明卡的內容：翻面、圖案、可以換成。放在 Dialog.Content 裡 */
export function MoneyCard({
  value,
  back,
  onTurn,
  onStep,
}: {
  value: MoneyValue;
  back: boolean;
  onTurn: (back: boolean) => void;
  /** 看前一種或後一種面額 */
  onStep: (by: 1 | -1) => void;
}) {
  const money = MONEY.find((item) => item.value === value)!;
  const swaps = exchanges(value);
  return (
    <>
      <div className="flex items-center gap-1.5 px-5 pt-4 pb-3 md:px-6 md:pt-5">
        <DialogPrimitive.Title aria-live="polite" className="text-ink mr-auto text-[clamp(1.4rem,2.1cqw,2.6rem)] leading-tight font-black">
          {value} 元介紹
        </DialogPrimitive.Title>
        <button type="button" aria-label="看前一種面額" className={PLAY_BTN} onClick={() => onStep(-1)}>
          <ChevronLeft size={20} aria-hidden />
        </button>
        <button type="button" aria-label="看後一種面額" className={PLAY_BTN} onClick={() => onStep(1)}>
          <ChevronRight size={20} aria-hidden />
        </button>
        <DialogPrimitive.Close aria-label="關閉" className={cn(PLAY_BTN, "ml-1.5")}>
          <X size={20} aria-hidden />
        </DialogPrimitive.Close>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 md:px-6 md:pb-6">
        {/* 按哪一面，場景裡那枚錢就翻到哪一面 */}
        <div role="group" aria-label="翻面" className="grid grid-cols-2 gap-2 md:grid-cols-1">
          {[false, true].map((side) => (
            <button
              key={String(side)}
              type="button"
              aria-pressed={back === side}
              onClick={() => onTurn(side)}
              className={cn(
                "flex min-h-14 cursor-pointer flex-col items-start gap-x-4 rounded-xl border-2 px-4 py-2.5 text-left transition-[background-color,border-color,transform] duration-press ease-out active:scale-[0.98] md:flex-row md:items-baseline",
                back === side ? "border-ink bg-secondary" : "border-border bg-card hover:bg-accent",
              )}
            >
              <span className="text-ink shrink-0 text-[clamp(1.05rem,1.35cqw,1.6rem)] font-black">{side ? "背面" : "正面"}</span>
              <span className="text-ink text-[clamp(1rem,1.25cqw,1.5rem)] leading-[1.6] font-bold text-balance">{side ? money.back : money.front}</span>
            </button>
          ))}
        </div>

        <h3 className="text-ink mt-5 text-[clamp(1.1rem,1.4cqw,1.7rem)] leading-[1.6] font-black md:mt-6">可以換成</h3>
        {swaps.length === 0 ? (
          <p className="text-ink-soft mt-1 text-[clamp(1rem,1.25cqw,1.5rem)] leading-[1.7] font-bold">1 元是最小的錢，不能再換成更小的了。</p>
        ) : (
          <ul className="divide-border mt-1 divide-y">
            {swaps.map((swap) => (
              <li key={swap.value} className="flex min-h-16 items-center gap-3 py-2 md:py-3">
                <span className="text-ink w-[6.4em] shrink-0 text-[clamp(1rem,1.25cqw,1.5rem)] font-bold tabular-nums">
                  {swap.count} {isBill(swap.value) ? "張" : "個"} {swap.value} 元
                </span>
                {/* 一個疊一個排開；放不下就疊得更密，數量還是看得出來 */}
                <span aria-hidden className="flex min-w-0 flex-1 gap-1 text-[clamp(0.72rem,1.05cqw,1.3rem)]">
                  {Array.from({ length: swap.count }, (_, i) => (
                    <span key={i} className="min-w-0 last:shrink-0">
                      <Money value={swap.value} className="ring-card ring-2" />
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
