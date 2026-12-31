import { Slider } from "@/components/atoms/shadcn/slider";

const MIN = 10;
const MAX = 2000;

/** 金額上限的滑桿；存在 localStorage 的 maxAmount，跟找零共用 */
export function MaxAmountSetting({
  title,
  label,
  value,
  onChange,
}: {
  title: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <section className="space-y-5">
      <h3 className="text-h3 text-ink">{title}</h3>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-ink text-sm font-medium">{label}</h4>
          <span className="text-ink text-sm font-medium tabular-nums">{value} 元</span>
        </div>
        <Slider aria-label={label} value={[value]} min={MIN} max={MAX} step={10} onValueChange={([next]) => onChange(next)} />
        <div className="text-caption text-muted-foreground flex justify-between">
          <span>{MIN} 元</span>
          <span>{MAX} 元</span>
        </div>
      </div>
    </section>
  );
}
