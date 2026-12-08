"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { useId, useState } from "react";

const ROUND = "size-24 rounded-full p-0 font-bold shadow-sm transition-transform duration-press ease-out active:scale-[0.97]";

/** 轉盤與扭蛋機共用：左上抽籤紀錄、右下主要動作、抽完的提示。疊在場景上，設定卡開著時跟場景一起停用 */
export function DrawControls({
  records,
  left,
  total,
  unit,
  recordOpen,
  action,
  exhausted,
  onRestore,
}: {
  records: string[];
  /** 還剩幾個；抽不完的模式不給 */
  left?: number;
  total: number;
  unit: string;
  /** 桌機一開始要不要攤開紀錄 */
  recordOpen: boolean;
  action: { label: string; onClick: () => void; disabled: boolean };
  exhausted: boolean;
  onRestore: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(() => recordOpen && window.matchMedia("(min-width: 768px)").matches);
  return (
    <>
      {open && (
        <aside
          id={id}
          aria-label="已抽出的名單"
          className="bg-card border-border absolute top-2 left-3 z-10 w-60 rounded-2xl border px-5 pt-4 pb-3 md:top-20 [#game-stage:fullscreen_&]:top-3"
        >
          <h2 className="text-h3 text-ink">抽籤紀錄</h2>
          {left !== undefined && (
            <p className="text-caption text-ink-soft mt-0.5 tabular-nums">
              還剩 {left} / {total} {unit}
            </p>
          )}
          {records.length === 0 ? (
            <p className="text-caption text-ink-soft mt-3 mb-1">還沒抽。</p>
          ) : (
            <ol className="divide-border mt-2 max-h-[40svh] divide-y overflow-y-auto">
              {records.map((label, index) => (
                <li key={index} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-ink-soft shrink-0 text-sm tabular-nums">
                    第 {index + 1} {unit}
                  </span>
                  <span className="text-ink min-w-0 truncate text-sm font-bold">{label}</span>
                </li>
              ))}
            </ol>
          )}
        </aside>
      )}

      <div className="absolute right-6 bottom-6 z-10 flex flex-col items-center gap-3">
        <Button
          variant="outline"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((on) => !on)}
          className={`${ROUND} bg-card size-20 text-sm`}
        >
          {open ? "隱藏記錄" : "顯示記錄"}
        </Button>
        <Button disabled={action.disabled} onClick={action.onClick} className={`${ROUND} text-xl`}>
          {action.label}
        </Button>
      </div>

      {exhausted && (
        <div className="bg-card border-border absolute right-36 bottom-6 left-4 z-10 mx-auto flex max-w-md flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4">
          <p className="text-h3 text-ink">都抽完了</p>
          <Button onClick={onRestore}>全部放回</Button>
        </div>
      )}
    </>
  );
}
