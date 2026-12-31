import Coin from "@/components/atoms/Coin";
import { AVAILABLE_COINS } from "@/lib/constants/game";
import { cn } from "@/lib/utils";

/** 題目會用到哪些錢，至少留一種 */
export function AvailableCoins({
  enabledCoins,
  setEnabledCoins,
}: {
  enabledCoins: number[];
  setEnabledCoins: (enabledCoins: number[]) => void;
}) {
  const toggle = (value: number) => {
    if (!enabledCoins.includes(value)) return setEnabledCoins([...enabledCoins, value]);
    if (enabledCoins.length > 1) setEnabledCoins(enabledCoins.filter((v) => v !== value));
  };

  return (
    <div className="space-y-2">
      <h4 className="text-ink text-sm font-medium">可用的錢</h4>
      <div className="grid grid-cols-3 gap-2 min-[400px]:grid-cols-5">
        {AVAILABLE_COINS.map(({ value, name }) => {
          const on = enabledCoins.includes(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(value)}
              className={cn(
                "text-ink duration-press flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-sm font-medium tabular-nums transition-[background-color,border-color,opacity,transform] ease-out active:scale-[0.97]",
                on ? "border-ink bg-secondary" : "border-border opacity-50 grayscale",
              )}
            >
              <span className="grid h-12 place-items-center">
                <Coin coinValue={value} size={48} />
              </span>
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
