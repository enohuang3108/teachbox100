"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/atoms/shadcn/tooltip";
import { cn } from "@/lib/utils";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ComponentProps, ReactNode } from "react";

/** 一群圖示鈕放在一起：第一顆等一下才出現名稱，滑到旁邊那顆馬上換 */
export const IconTips = ({ children }: { children: ReactNode }) => (
  <TooltipProvider delayDuration={350} skipDelayDuration={600}>
    {children}
  </TooltipProvider>
);

/** 只有圖示的按鈕：滑過或 Tab 停在上面顯示操作名稱。要放在 IconTips 裡。label 給報讀軟體，要講是對哪一個 */
export const IconButton = ({ tip, label, className, ...props }: { tip: string; label: string } & Omit<ComponentProps<typeof Button>, "aria-label" | "size" | "variant">) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        {...props}
        variant="ghost"
        size="icon"
        aria-label={label}
        className={cn(
          "text-muted-foreground hover:text-ink hover:bg-sand duration-hover shrink-0 rounded-full transition-[background-color,color,transform] ease-out active:scale-[0.97]",
          className,
        )}
      />
    </TooltipTrigger>
    {/* 清單與視窗會裁切超出去的東西，掛到最外層 */}
    <TooltipPrimitive.Portal>
      <TooltipContent className="z-(--z-toast) font-bold motion-reduce:animate-none">{tip}</TooltipContent>
    </TooltipPrimitive.Portal>
  </Tooltip>
);
