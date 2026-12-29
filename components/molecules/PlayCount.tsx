import { cn } from "@/lib/utils";
import { Gamepad2 } from "lucide-react";

/** 上萬寫成「1.2 萬」 */
export const shortCount = (n: number) => (n < 10_000 ? String(n) : `${Math.floor(n / 1_000) / 10} 萬`);

/** 一份共享題庫被玩過幾局，像影片的觀看次數。0 不顯示 */
export function PlayCount({ n, className }: { n: number; className?: string }) {
  if (n <= 0) return null;
  const label = `共玩過 ${n} 局`;
  return (
    <span title={label} className={cn("flex items-center gap-1 tabular-nums", className)}>
      <Gamepad2 className="size-4.5" aria-hidden />
      <span aria-hidden>{shortCount(n)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
