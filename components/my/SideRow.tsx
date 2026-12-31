import type { ReactNode } from "react";

/** 「我的教材」左欄小卡的一行：左邊是什麼，右邊是現在的值或能做的事 */
export const SideRow = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <div className="flex min-h-12 items-center justify-between gap-4 pr-2 pl-5">
    <span className="text-ink-soft shrink-0">{label}</span>
    {children}
  </div>
);

/** 右邊可以按的 */
export const SIDE_ACTION = "text-ink hover:bg-sand focus-visible:ring-ring duration-hover flex h-9 min-w-0 cursor-pointer items-center gap-2 rounded-full px-3 font-bold outline-none transition-[background-color,transform] ease-out focus-visible:ring-2 active:scale-[0.97] [&>svg]:size-4 [&>svg]:shrink-0";
