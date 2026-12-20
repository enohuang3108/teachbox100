"use client";

import { useState, type ComponentProps, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

/**
 * 放開才觸發的按鈕，按著滑出去就取消。給兩隊同時搶答用，外觀由 className 決定；按著時有 `data-pressed`。
 * 不用 click：同一塊觸控螢幕上兩隊同時按時，第二根手指不一定有 click；pointer 事件每根手指各自派送。
 * 換題時要換 key（帶題目 id），上一題還按著沒放的手指才不會答到下一題。
 */
export function ReleaseButton({
  onRelease,
  disabled,
  className,
  ...props
}: Omit<ComponentProps<"button">, "onClick" | "type"> & { onRelease: (pointerActivated: boolean) => void }) {
  /** 正按著這顆的手指，以及它現在還在不在按鈕上 */
  const [press, setPress] = useState<{ id: number; inside: boolean } | null>(null);
  // 按著時被停用（對手先答了）就作廢：停用的按鈕不一定收得到放開，留著會讓這顆之後按不動
  if (disabled && press) setPress(null);
  const isInside = (event: PointerEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  };
  const cancel = (event: PointerEvent) => {
    if (event.pointerId === press?.id) setPress(null);
  };

  return (
    <button
      {...props}
      type="button"
      disabled={disabled}
      data-pressed={press?.inside || undefined}
      onPointerDown={(event) => {
        if (event.button !== 0 || disabled || press) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setPress({ id: event.pointerId, inside: true });
      }}
      onPointerMove={(event) => {
        if (event.pointerId !== press?.id) return;
        const inside = isInside(event);
        if (inside !== press.inside) setPress({ ...press, inside });
      }}
      onPointerUp={(event) => {
        if (event.pointerId !== press?.id) return;
        setPress(null);
        if (!disabled && isInside(event)) onRelease(true);
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      // 鍵盤與輔助工具觸發的 click 沒有 pointer 事件，detail 是 0
      onClick={(event) => event.detail === 0 && onRelease(false)}
      // 觸控長按不跳選單，按久一點再放開也算
      onContextMenu={(event) => event.preventDefault()}
      className={cn("touch-manipulation select-none data-pressed:scale-[0.97] disabled:pointer-events-none", className)}
    />
  );
}
