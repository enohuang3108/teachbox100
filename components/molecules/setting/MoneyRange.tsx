import { Slider } from "@/components/atoms/shadcn/slider";
import { useEffect, useState } from "react";

const MIN_LIMIT = 10;
const MAX_LIMIT = 2000;
const STEP = 10;
const DEFAULT_RANGE = { minAmount: 10, maxAmount: 300 };

export const useMoneyRange = () => {
  const [moneyRange, setMoneyRange] = useState(DEFAULT_RANGE);

  useEffect(() => {
    const savedMin = Number(localStorage.getItem("coinValueMinAmount"));
    const savedMax = Number(localStorage.getItem("coinValueMaxAmount"));

    // 保留舊版「最大金錢上限」設定，讓既有使用者升級後仍維持原本的上限。
    const legacyMax = Number(localStorage.getItem("maxAmount"));
    const maxAmount =
      savedMax >= MIN_LIMIT && savedMax <= MAX_LIMIT
        ? savedMax
        : legacyMax >= MIN_LIMIT && legacyMax <= MAX_LIMIT
          ? legacyMax
          : DEFAULT_RANGE.maxAmount;
    const minAmount =
      savedMin >= MIN_LIMIT && savedMin <= maxAmount
        ? savedMin
        : DEFAULT_RANGE.minAmount;

    setMoneyRange({ minAmount, maxAmount });
  }, []);

  const updateRange = (nextRange: typeof DEFAULT_RANGE) => {
    setMoneyRange(nextRange);
    localStorage.setItem("coinValueMinAmount", String(nextRange.minAmount));
    localStorage.setItem("coinValueMaxAmount", String(nextRange.maxAmount));
  };

  return { ...moneyRange, setMoneyRange: updateRange };
};

export function MoneyRange({
  minAmount,
  maxAmount,
  onChange,
}: {
  minAmount: number;
  maxAmount: number;
  onChange: (range: typeof DEFAULT_RANGE) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-ink text-sm font-medium">總金額</h4>
        <span className="text-ink text-sm font-medium tabular-nums">
          {minAmount}～{maxAmount} 元
        </span>
      </div>
      <Slider
        aria-label="總金額"
        value={[minAmount, maxAmount]}
        min={MIN_LIMIT}
        max={MAX_LIMIT}
        step={STEP}
        minStepsBetweenThumbs={1}
        onValueChange={([min, max]) => onChange({ minAmount: min, maxAmount: max })}
      />
      <div className="text-caption text-muted-foreground flex justify-between">
        <span>{MIN_LIMIT} 元</span>
        <span>{MAX_LIMIT} 元</span>
      </div>
    </div>
  );
}
